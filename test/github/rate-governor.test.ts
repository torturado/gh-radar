import { describe, expect, it, vi } from "vitest";
import { RateGovernor } from "../../src/github/rate-governor.js";
import { defaultConfig } from "../../src/config/defaults.js";
import { DegradedModeError } from "../../src/github/types.js";

describe("rate governor", () => {
  it("respects concurrency", async () => {
    const governor = new RateGovernor({ ...defaultConfig.rate_limits, max_concurrency: 2, min_delay_ms: 0 });
    let active = 0;
    let max = 0;
    await Promise.all(Array.from({ length: 5 }, (_, i) => governor.schedule({
      api: "rest",
      endpoint: String(i),
      repo: "o/r",
      priority: "normal",
      estimatedCost: 1,
      run: async () => {
        active += 1;
        max = Math.max(max, active);
        await new Promise((resolve) => setTimeout(resolve, 10));
        active -= 1;
        return { data: i, status: 200, headers: { "x-ratelimit-remaining": 10 } };
      }
    })));
    expect(max).toBeLessThanOrEqual(2);
  });

  it("waits for retry-after with fake timers", async () => {
    vi.useFakeTimers();
    const governor = new RateGovernor({ ...defaultConfig.rate_limits, min_delay_ms: 0 });
    const promise = governor.schedule({ api: "rest", endpoint: "x", repo: "o/r", priority: "normal", estimatedCost: 1, run: async () => ({ data: true, status: 200, headers: { "retry-after": 1 } }) });
    await vi.advanceTimersByTimeAsync(1000);
    await expect(promise).resolves.toBeTruthy();
    vi.useRealTimers();
  });

  it("produces degraded path when optional local budget is low", async () => {
    const governor = new RateGovernor({ ...defaultConfig.rate_limits, read_budget_per_hour: 0 });
    await expect(governor.schedule({ api: "rest", endpoint: "x", repo: "o/r", priority: "low", estimatedCost: 1, run: async () => ({ data: true, status: 200, headers: {} }) })).rejects.toBeInstanceOf(DegradedModeError);
    expect(governor.degraded).toBe(true);
  });
});
