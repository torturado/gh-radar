import { join } from "node:path";
import { homedir } from "node:os";
import type { GhRadarConfig } from "./schema.js";

export const defaultConfig: GhRadarConfig = {
  sync: {
    since: "72h",
    include_issues: true,
    include_prs: true,
    hydrate_comments: "none",
    max_comments_per_issue: 0
  },
  rate_limits: {
    max_concurrency: 4,
    read_budget_per_hour: 3000,
    graphql_point_budget_per_hour: 3000,
    min_delay_ms: 250,
    retry_backoff: "exponential_with_jitter"
  },
  analysis: {
    duplicate_threshold: 0.86,
    regression_threshold: 0.75,
    pr_high_risk_threshold: 0.72
  },
  output: {
    format: "markdown",
    include_drafts: true,
    include_low_confidence: false
  },
  actions: {
    write_to_github: false
  }
};

export function defaultDbPath(): string {
  const base = process.env.XDG_CACHE_HOME ?? join(homedir(), ".cache");
  return join(base, "gh-radar", "gh-radar.sqlite");
}
