import { writeFileSync } from "node:fs";
import { openDb } from "../../store/db.js";
import { IssueStore } from "../../store/issue-store.js";
import { ClusterStore } from "../../store/cluster-store.js";
import { loadConfig } from "../../config/config-loader.js";
import { parseRepoSlug } from "../../domain/repo.js";
import { renderSummaryIssueDraft } from "../../output/draft-issue.js";

export async function runDraft(repoInput: string, options: any): Promise<void> {
  if (options.type !== "summary-issue") throw new Error("Unsupported draft type. v0.1 supports only summary-issue.");
  if (!options.cluster) throw new Error("--cluster is required.");
  if (!options.out) throw new Error("--out is required.");
  const repo = parseRepoSlug(repoInput);
  const loaded = loadConfig(options);
  const db = openDb(loaded.dbPath);
  try {
    const issueStore = new IssueStore(db);
    const cluster = new ClusterStore(db).list(repo.slug).find((item) => item.id === options.cluster);
    if (!cluster) throw new Error(`Cluster ${options.cluster} not found.`);
    const issues = cluster.members.flatMap((member) => {
      const issue = issueStore.get(repo.slug, member.item_number);
      return issue ? [issue] : [];
    });
    writeFileSync(options.out, renderSummaryIssueDraft(cluster, issues));
    if (!loaded.json) console.log(`Wrote ${options.out}.`);
  } finally {
    db.close();
  }
}
