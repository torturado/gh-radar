import type Database from "better-sqlite3";

export type ApiUsageInput = {
  repo: string;
  api: "rest" | "graphql";
  endpoint: string;
  method: string;
  status: number;
  cost: number;
  remaining?: number;
  reset_at?: string;
  mutation?: 0 | 1;
};

export class ApiUsageStore {
  constructor(private readonly db: Database.Database) {}

  record(input: ApiUsageInput): void {
    this.db.prepare(`
      insert into api_usage(repo, api, endpoint, method, status, cost, remaining, reset_at, mutation, created_at)
      values (@repo, @api, @endpoint, @method, @status, @cost, @remaining, @reset_at, @mutation, @created_at)
    `).run({ ...input, remaining: input.remaining ?? null, reset_at: input.reset_at ?? null, mutation: input.mutation ?? 0, created_at: new Date().toISOString() });
  }

  budget(repo: string) {
    const row = this.db.prepare(`
      select count(*) as restRequests,
        sum(case when status = 304 then 1 else 0 end) as notModifiedCount,
        max(remaining) as remaining,
        max(reset_at) as reset
      from api_usage where repo = ? and api = 'rest'
    `).get(repo) as { restRequests: number; notModifiedCount: number | null; remaining: number | null; reset: string | null };
    return {
      restRequests: row.restRequests,
      mutationCount: 0 as const,
      notModifiedCount: row.notModifiedCount ?? 0,
      remaining: row.remaining ?? undefined,
      reset: row.reset ?? undefined
    };
  }
}
