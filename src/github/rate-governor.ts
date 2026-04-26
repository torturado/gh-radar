import type { GhRadarConfig } from "../config/schema.js";
import { DegradedModeError, type ApiJob, type ApiResponse } from "./types.js";

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function headerNumber(headers: Record<string, string | number | undefined>, key: string): number | undefined {
  const value = headers[key] ?? headers[key.toLowerCase()];
  if (value === undefined) return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

export class RateGovernor {
  private active = 0;
  private queue: Array<() => void> = [];
  private nextStart = 0;
  private usedThisHour = 0;
  private remoteRemaining: number | undefined;
  private remoteResetAt: number | undefined;
  public degraded = false;
  public skippedWork: string[] = [];

  constructor(private readonly config: GhRadarConfig["rate_limits"]) {}

  async schedule<T>(job: ApiJob<T>): Promise<ApiResponse<T>> {
    if (this.remoteRemaining !== undefined && this.remoteRemaining <= 1 && job.priority === "low") {
      this.degraded = true;
      const reset = this.remoteResetAt ? new Date(this.remoteResetAt).toISOString() : "unknown";
      const message = `Skipped optional work for ${job.endpoint}; GitHub REST budget is nearly exhausted (reset: ${reset}).`;
      this.skippedWork.push(message);
      throw new DegradedModeError(message, this.skippedWork);
    }
    if (this.usedThisHour + job.estimatedCost > this.config.read_budget_per_hour && job.priority === "low") {
      this.degraded = true;
      const message = `Skipped optional work for ${job.endpoint}; local REST budget is low.`;
      this.skippedWork.push(message);
      throw new DegradedModeError(message, this.skippedWork);
    }
    await this.acquire();
    try {
      const wait = Math.max(0, this.nextStart - Date.now());
      if (wait) await sleep(wait);
      this.nextStart = Date.now() + this.config.min_delay_ms;
      let attempt = 0;
      while (true) {
        try {
          const response = await job.run();
          this.usedThisHour += job.estimatedCost;
          await this.observe(response.headers, response.status);
          return response;
        } catch (error: any) {
          const status = Number(error?.status ?? error?.response?.status ?? 0);
          const headers = (error?.response?.headers ?? error?.headers ?? {}) as Record<string, string | number | undefined>;
          await this.observe(headers, status);
          if ((status === 403 || status === 429) && headerNumber(headers, "x-ratelimit-remaining") === 0) {
            const reset = headerNumber(headers, "x-ratelimit-reset");
            const resetText = reset ? new Date(reset * 1000).toISOString() : "unknown";
            throw new DegradedModeError(`GitHub REST rate limit exhausted; reset at ${resetText}.`, this.skippedWork);
          }
          if (![403, 429, 500, 502, 503, 504].includes(status) || attempt >= 5) throw error;
          const retryAfter = headerNumber(headers, "retry-after");
          const backoff = retryAfter ? retryAfter * 1000 : Math.max(60_000, 2 ** attempt * 1000 + Math.floor(Math.random() * 500));
          attempt += 1;
          await sleep(backoff);
        }
      }
    } finally {
      this.release();
    }
  }

  private async observe(headers: Record<string, string | number | undefined>, status: number): Promise<void> {
    const retryAfter = headerNumber(headers, "retry-after");
    if (retryAfter) await sleep(retryAfter * 1000);
    const remaining = headerNumber(headers, "x-ratelimit-remaining");
    const reset = headerNumber(headers, "x-ratelimit-reset");
    if (remaining !== undefined) this.remoteRemaining = remaining;
    if (reset !== undefined) this.remoteResetAt = reset * 1000;
    if (remaining === 0 && reset) {
      this.degraded = true;
      this.skippedWork.push(`GitHub REST budget exhausted; reset at ${new Date(reset * 1000).toISOString()}.`);
    }
    if (status === 403 || status === 429) this.degraded = true;
  }

  private async acquire(): Promise<void> {
    if (this.active < this.config.max_concurrency) {
      this.active += 1;
      return;
    }
    await new Promise<void>((resolve) => this.queue.push(resolve));
    this.active += 1;
  }

  private release(): void {
    this.active -= 1;
    const next = this.queue.shift();
    if (next) next();
  }
}
