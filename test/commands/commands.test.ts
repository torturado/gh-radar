import { existsSync, mkdtempSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { openDb } from "../../src/store/db.js";
import { IssueStore } from "../../src/store/issue-store.js";
import { ClusterStore } from "../../src/store/cluster-store.js";
import { runCluster } from "../../src/cli/commands/cluster.js";
import { runReport } from "../../src/cli/commands/report.js";
import { runDraft } from "../../src/cli/commands/draft.js";

let dir: string;
let dbPath: string;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "gh-radar-cmd-"));
  dbPath = join(dir, "test.sqlite");
});

afterEach(() => rmSync(dir, { recursive: true, force: true }));

function seedIssues() {
  const db = openDb(dbPath);
  const store = new IssueStore(db);
  for (const n of [1, 2]) {
    store.upsert({ repo: "o/r", number: n, kind: "issue", is_pull_request: 0, title: "TypeError crash on linux", body: "v1.2.3 linux `bun test` TypeError: boom\n    at run (/app/src/a.ts:1:2)", state: "open", user_login: "u", html_url: `https://github.com/o/r/issues/${n}`, created_at: `2026-01-0${n}T00:00:00Z`, updated_at: `2026-01-0${n}T00:00:00Z`, comments: 1, reactions: 1 });
  }
  db.close();
}

describe("commands", () => {
  it("report writes markdown and draft rejects unsupported type", async () => {
    seedIssues();
    await runCluster("o/r", { db: dbPath, kind: "issues", json: true });
    const out = join(dir, "report.md");
    await runReport("o/r", { db: dbPath, out, json: true });
    expect(existsSync(out)).toBe(true);
    expect(readFileSync(out, "utf8")).toContain("# gh-radar report for o/r");
    await expect(runDraft("o/r", { db: dbPath, cluster: "issue-1", type: "bad", out: join(dir, "draft.md") })).rejects.toThrow("Unsupported");
  });

  it("cluster member upsert is available for draft", async () => {
    const db = openDb(dbPath);
    const issues = new IssueStore(db);
    issues.upsert({ repo: "o/r", number: 1, kind: "issue", is_pull_request: 0, title: "a", body: "body", state: "open", user_login: "u", html_url: "url", created_at: "1", updated_at: "1", comments: 0, reactions: 0 });
    new ClusterStore(db).upsert({ repo: "o/r", id: "issue-1", kind: "issues", canonical_number: 1, score: 1, regression_score: 0, is_regression: 0, summary: "s", created_at: "1", updated_at: "1" }, [{ repo: "o/r", cluster_id: "issue-1", item_kind: "issue", item_number: 1, similarity: 1 }]);
    db.close();
    const out = join(dir, "draft.md");
    await runDraft("o/r", { db: dbPath, cluster: "issue-1", type: "summary-issue", out, json: true });
    expect(readFileSync(out, "utf8")).toContain("maintainer confirmation needed");
  });
});
