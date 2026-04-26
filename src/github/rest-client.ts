import { Octokit } from "@octokit/rest";
import type { GhRadarConfig } from "../config/schema.js";
import type { ApiUsageStore } from "../store/api-usage-store.js";
import { SyncStateStore } from "../store/sync-state-store.js";
import { parseRepoSlug, type RepoSlug } from "../domain/repo.js";
import type { IssueRecord } from "../domain/issue.js";
import type { PullRequestRecord } from "../domain/pull-request.js";
import { parseTimeWindow } from "../util/time-window.js";
import { RateGovernor } from "./rate-governor.js";
import { EtagCache } from "./etag-cache.js";
import { DegradedModeError, type ApiResponse } from "./types.js";

function normalizeHeaders(headers: Record<string, unknown>): Record<string, string | number | undefined> {
  const out: Record<string, string | number | undefined> = {};
  for (const [key, value] of Object.entries(headers)) {
    if (typeof value === "string" || typeof value === "number" || value === undefined) out[key.toLowerCase()] = value;
  }
  return out;
}

function remaining(headers: Record<string, string | number | undefined>): number | undefined {
  const value = headers["x-ratelimit-remaining"];
  return value === undefined ? undefined : Number(value);
}

function resetAt(headers: Record<string, string | number | undefined>): string | undefined {
  const value = headers["x-ratelimit-reset"];
  return value === undefined ? undefined : new Date(Number(value) * 1000).toISOString();
}

export class GitHubRestClient {
  private readonly octokit: Octokit;
  private readonly governor: RateGovernor;

  constructor(
    config: GhRadarConfig,
    private readonly apiUsage: ApiUsageStore,
    syncState: SyncStateStore,
    private readonly repoSlug: string,
    private readonly progress: (message: string) => void = () => {}
  ) {
    this.octokit = new Octokit({ auth: process.env.GITHUB_TOKEN || undefined, userAgent: "gh-radar/0.1", request: { timeout: 30_000 } });
    this.governor = new RateGovernor(config.rate_limits);
    this.etags = new EtagCache(syncState, repoSlug);
  }

  private readonly etags: EtagCache;

  get degraded(): boolean {
    return this.governor.degraded;
  }

  get skippedWork(): string[] {
    return this.governor.skippedWork;
  }

  async sync(config: GhRadarConfig): Promise<{ issues: IssueRecord[]; prs: PullRequestRecord[] }> {
    const repo = parseRepoSlug(this.repoSlug);
    this.progress(`Checking repository ${repo.slug}.`);
    await this.repoMetadata(repo);
    this.progress("Syncing recent issues.");
    const issues = config.sync.include_issues ? await this.issues(repo, config.sync.since) : [];
    this.progress(`Synced ${issues.length} issue-shaped records. Syncing recent PRs.`);
    let prs: PullRequestRecord[] = [];
    if (config.sync.include_prs) {
      try {
        prs = await this.pullRequests(repo, config.sync.since);
      } catch (error) {
        if (!(error instanceof DegradedModeError)) throw error;
        this.progress("PR sync degraded because GitHub API budget is exhausted.");
        this.governor.degraded = true;
      }
    }
    return { issues, prs };
  }

  private async request<T>(endpoint: string, repo: string, run: () => Promise<{ data: T; headers: Record<string, unknown>; status: number }>, priority: "low" | "normal" | "high" = "normal"): Promise<ApiResponse<T>> {
    const response = await this.governor.schedule({
      api: "rest",
      endpoint,
      repo,
      priority,
      estimatedCost: 1,
      run: async () => {
        const result = await run();
        return { data: result.data, headers: normalizeHeaders(result.headers), status: result.status };
      }
    });
    this.apiUsage.record({
      repo,
      api: "rest",
      endpoint,
      method: "GET",
      status: response.status,
      cost: 1,
      remaining: remaining(response.headers),
      reset_at: resetAt(response.headers),
      mutation: 0
    });
    return response;
  }

  private async repoMetadata(repo: RepoSlug): Promise<void> {
    await this.request(`GET /repos/${repo.slug}`, repo.slug, () => this.octokit.repos.get({ owner: repo.owner, repo: repo.repo }));
  }

  private async issues(repo: RepoSlug, sinceInput: string): Promise<IssueRecord[]> {
    const since = parseTimeWindow(sinceInput).toISOString();
    const out: IssueRecord[] = [];
    let page = 1;
    while (true) {
      const resource = `issues:state=all:page=${page}:since=${since}`;
      const headers = this.etags.headers(resource);
      try {
        const res = await this.request(`GET /repos/${repo.slug}/issues?page=${page}`, repo.slug, () => this.octokit.issues.listForRepo({ owner: repo.owner, repo: repo.repo, state: "all", since, per_page: 100, page, headers }));
        if (res.status === 304) {
          out.push(...(this.etags.cached<IssueRecord[]>(resource) ?? []));
        } else {
          const rows = (res.data as any[]).map((item) => this.mapIssue(repo.slug, item));
          out.push(...rows);
          this.etags.save(resource, res.status, res.headers, rows);
          if (rows.length < 100) break;
        }
      } catch (error: any) {
        if (error.status === 304) {
          this.apiUsage.record({ repo: repo.slug, api: "rest", endpoint: `GET /repos/${repo.slug}/issues?page=${page}`, method: "GET", status: 304, cost: 1, mutation: 0 });
          out.push(...(this.etags.cached<IssueRecord[]>(resource) ?? []));
        } else {
          throw error;
        }
      }
      page += 1;
      if (page > 10) break;
    }
    return out;
  }

  private async pullRequests(repo: RepoSlug, sinceInput: string): Promise<PullRequestRecord[]> {
    const since = parseTimeWindow(sinceInput).getTime();
    const out: PullRequestRecord[] = [];
    const hydrationLimit = 50;
    let hydrated = 0;
    let reportedHydrationLimit = false;
    let page = 1;
    while (true) {
      const resource = `pulls:state=all:page=${page}`;
      const headers = this.etags.headers(resource);
      try {
        this.progress(`Listing PR page ${page}.`);
        const res = await this.request(`GET /repos/${repo.slug}/pulls?page=${page}`, repo.slug, () => this.octokit.pulls.list({ owner: repo.owner, repo: repo.repo, state: "all", sort: "updated", direction: "desc", per_page: 100, page, headers }));
        const list = res.status === 304 ? (this.etags.cached<any[]>(resource) ?? []) : res.data as any[];
        if (res.status !== 304) this.etags.save(resource, res.status, res.headers, list);
        for (const item of list) {
          if (new Date(item.updated_at).getTime() < since) continue;
          if (hydrated >= hydrationLimit) {
            if (!reportedHydrationLimit) {
              this.progress(`PR hydration limit reached (${hydrationLimit}); remaining recent PRs will use list metadata.`);
              this.governor.skippedWork.push(`Skipped detailed hydration after ${hydrationLimit} recent PRs.`);
              reportedHydrationLimit = true;
            }
            this.governor.degraded = true;
            out.push(this.mapPullFallback(repo.slug, item));
            continue;
          }
          hydrated += 1;
          if (hydrated === 1 || hydrated % 10 === 0) this.progress(`Hydrating PR details ${hydrated}/${hydrationLimit}.`);
          try {
            out.push(await this.hydratePull(repo, item.number, item));
          } catch (error) {
            if (!(error instanceof DegradedModeError)) throw error;
            this.progress(`Skipping optional PR detail hydration because API budget is low.`);
            out.push(this.mapPullFallback(repo.slug, item));
          }
        }
        if (list.length === 0 || list.every((item: any) => new Date(item.updated_at).getTime() < since)) break;
        if (list.length < 100) break;
      } catch (error: any) {
        if (error.status === 304) {
          this.apiUsage.record({ repo: repo.slug, api: "rest", endpoint: `GET /repos/${repo.slug}/pulls?page=${page}`, method: "GET", status: 304, cost: 1, mutation: 0 });
          const list = this.etags.cached<any[]>(resource) ?? [];
          for (const item of list) if (new Date(item.updated_at).getTime() >= since) {
            if (hydrated++ >= hydrationLimit) {
              out.push(this.mapPullFallback(repo.slug, item));
              continue;
            }
            try {
              out.push(await this.hydratePull(repo, item.number, item));
            } catch (error) {
              if (!(error instanceof DegradedModeError)) throw error;
              out.push(this.mapPullFallback(repo.slug, item));
            }
          }
        } else {
          throw error;
        }
      }
      page += 1;
      if (page > 10) break;
    }
    return out;
  }

  private mapPullFallback(repo: string, data: any): PullRequestRecord {
    return {
      repo,
      number: data.number,
      title: data.title ?? "",
      body: data.body ?? "",
      state: data.state ?? "unknown",
      user_login: data.user?.login ?? "",
      html_url: data.html_url ?? "",
      created_at: data.created_at,
      updated_at: data.updated_at,
      merged_at: data.merged_at ?? null,
      additions: 0,
      deletions: 0,
      changed_files: 0,
      file_paths_json: "[]",
      checks_state: "unknown",
      risk_score: 0,
      risk_label: "Low",
      risk_reasons_json: JSON.stringify(["Detailed PR hydration skipped to preserve API budget."])
    };
  }

  private async hydratePull(repo: RepoSlug, number: number, fallback: any): Promise<PullRequestRecord> {
    const detail = await this.request(`GET /repos/${repo.slug}/pulls/${number}`, repo.slug, () => this.octokit.pulls.get({ owner: repo.owner, repo: repo.repo, pull_number: number }), "low");
    let files: string[] = [];
    try {
      const fileRes = await this.request(`GET /repos/${repo.slug}/pulls/${number}/files`, repo.slug, () => this.octokit.pulls.listFiles({ owner: repo.owner, repo: repo.repo, pull_number: number, per_page: 100 }), "low");
      files = (fileRes.data as any[]).map((file) => file.filename);
    } catch {
      this.governor.degraded = true;
      this.governor.skippedWork.push(`Skipped PR file hydration for #${number}.`);
    }
    const data: any = detail.data ?? fallback;
    return {
      repo: repo.slug,
      number,
      title: data.title ?? "",
      body: data.body ?? "",
      state: data.state ?? "unknown",
      user_login: data.user?.login ?? "",
      html_url: data.html_url ?? "",
      created_at: data.created_at,
      updated_at: data.updated_at,
      merged_at: data.merged_at ?? null,
      additions: data.additions ?? 0,
      deletions: data.deletions ?? 0,
      changed_files: data.changed_files ?? files.length,
      file_paths_json: JSON.stringify(files),
      checks_state: "unknown",
      risk_score: 0,
      risk_label: "Low",
      risk_reasons_json: "[]"
    };
  }

  private mapIssue(repo: string, item: any): IssueRecord {
    const isPr = item.pull_request ? 1 : 0;
    return {
      repo,
      number: item.number,
      kind: isPr ? "pull_request" : "issue",
      is_pull_request: isPr,
      title: item.title ?? "",
      body: item.body ?? "",
      state: item.state ?? "unknown",
      user_login: item.user?.login ?? "",
      html_url: item.html_url ?? "",
      created_at: item.created_at,
      updated_at: item.updated_at,
      comments: item.comments ?? 0,
      reactions: item.reactions?.total_count ?? 0
    };
  }
}
