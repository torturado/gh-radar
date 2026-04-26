import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type Database from "better-sqlite3";
import { openDb } from "../../src/store/db.js";
import { IssueStore } from "../../src/store/issue-store.js";
import { PullRequestStore } from "../../src/store/pr-store.js";
import { ClusterStore } from "../../src/store/cluster-store.js";
import { ApiUsageStore } from "../../src/store/api-usage-store.js";

let dir: string;
let db: Database.Database;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "gh-radar-db-"));
  db = openDb(join(dir, "test.sqlite"));
});

afterEach(() => {
  db.close();
  rmSync(dir, { recursive: true, force: true });
});

describe("stores", () => {
  it("migrates schema and upserts issue preserving primary key", () => {
    expect(db.prepare("select name from sqlite_master where name = 'issues'").get()).toBeTruthy();
    const store = new IssueStore(db);
    const issue: any = { repo: "o/r", number: 1, kind: "issue", is_pull_request: 0, title: "a", body: "b", state: "open", user_login: "u", html_url: "u", created_at: "1", updated_at: "1", comments: 0, reactions: 0 };
    store.upsert(issue);
    store.upsert({ ...issue, title: "new" });
    expect(store.get("o/r", 1)?.title).toBe("new");
  });

  it("stores PR risk fields", () => {
    const store = new PullRequestStore(db);
    const pr: any = { repo: "o/r", number: 1, title: "p", body: "", state: "open", user_login: "u", html_url: "", created_at: "1", updated_at: "1", merged_at: null, additions: 1, deletions: 2, changed_files: 3, file_paths_json: "[]", checks_state: "unknown", risk_score: 0.5, risk_label: "Medium", risk_reasons_json: "[\"x\"]" };
    store.upsert(pr);
    expect(store.list("o/r")[0]?.risk_label).toBe("Medium");
  });

  it("upserts cluster members idempotently and records api usage", () => {
    const clusters = new ClusterStore(db);
    const cluster: any = { repo: "o/r", id: "issue-1", kind: "issues", canonical_number: 1, score: 1, regression_score: 0, is_regression: 0, summary: "s", created_at: "1", updated_at: "1" };
    const member: any = { repo: "o/r", cluster_id: "issue-1", item_kind: "issue", item_number: 1, similarity: 1 };
    clusters.upsert(cluster, [member]);
    clusters.upsert(cluster, [member]);
    expect(clusters.list("o/r")[0]?.members).toHaveLength(1);
    const usage = new ApiUsageStore(db);
    usage.record({ repo: "o/r", api: "rest", endpoint: "GET /x", method: "GET", status: 200, cost: 1, remaining: 10 });
    expect(usage.budget("o/r").restRequests).toBe(1);
  });
});
