import { writeFileSync } from "node:fs";
import { openDb } from "../../store/db.js";
import { IssueStore } from "../../store/issue-store.js";
import { PullRequestStore } from "../../store/pr-store.js";
import { ClusterStore } from "../../store/cluster-store.js";
import { ApiUsageStore } from "../../store/api-usage-store.js";
import { loadConfig } from "../../config/config-loader.js";
import { parseRepoSlug } from "../../domain/repo.js";
import { renderMarkdownReport } from "../../output/markdown-report.js";

export async function runReport(repoInput: string, options: any): Promise<void> {
  if (!options.out) throw new Error("--out is required.");
  const repo = parseRepoSlug(repoInput);
  const loaded = loadConfig(options);
  const db = openDb(loaded.dbPath);
  try {
    const issues = new IssueStore(db);
    const clusters = new ClusterStore(db).list(repo.slug).map((cluster) => ({
      ...cluster,
      issues: cluster.members.flatMap((member) => {
        const issue = issues.get(repo.slug, member.item_number);
        return issue ? [issue] : [];
      })
    }));
    const budgetBase = new ApiUsageStore(db).budget(repo.slug);
    const md = renderMarkdownReport({
      repo: repo.slug,
      generatedAt: new Date().toISOString(),
      clusters,
      prs: new PullRequestStore(db).list(repo.slug),
      apiBudget: { ...budgetBase, degraded: Boolean(options.degraded), skippedWork: options.skippedWork ?? [] }
    });
    writeFileSync(options.out, md);
    if (!loaded.json) console.log(`Wrote ${options.out}.`);
  } finally {
    db.close();
  }
}
