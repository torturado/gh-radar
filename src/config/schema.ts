import { z } from "zod";

export const configSchema = z.object({
  repo: z.string().optional(),
  sync: z.object({
    since: z.string(),
    include_issues: z.boolean(),
    include_prs: z.boolean(),
    hydrate_comments: z.enum(["none", "recent-only"]),
    max_comments_per_issue: z.number().int().min(0)
  }),
  rate_limits: z.object({
    max_concurrency: z.number().int().min(1),
    read_budget_per_hour: z.number().int().min(1),
    graphql_point_budget_per_hour: z.number().int().min(0),
    min_delay_ms: z.number().int().min(0),
    retry_backoff: z.literal("exponential_with_jitter")
  }),
  analysis: z.object({
    duplicate_threshold: z.number().min(0).max(1),
    regression_threshold: z.number().min(0).max(1),
    pr_high_risk_threshold: z.number().min(0).max(1)
  }),
  output: z.object({
    format: z.literal("markdown"),
    include_drafts: z.boolean(),
    include_low_confidence: z.boolean()
  }),
  actions: z.object({
    write_to_github: z.literal(false)
  })
});

export type GhRadarConfig = z.infer<typeof configSchema>;

export type LoadedConfig = {
  config: GhRadarConfig;
  dbPath: string;
  verbose: boolean;
  json: boolean;
};
