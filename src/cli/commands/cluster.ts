import { openDb } from "../../store/db.js";
import { IssueStore } from "../../store/issue-store.js";
import { ClusterStore } from "../../store/cluster-store.js";
import { loadConfig } from "../../config/config-loader.js";
import { parseRepoSlug } from "../../domain/repo.js";
import { clusterIssues } from "../../analysis/cluster.js";

export async function runCluster(repoInput: string, options: any): Promise<void> {
  if (options.kind && options.kind !== "issues") throw new Error("v0.1 only supports --kind issues.");
  const repo = parseRepoSlug(repoInput);
  const loaded = loadConfig(options);
  const db = openDb(loaded.dbPath);
  try {
    const issueStore = new IssueStore(db);
    const clusterStore = new ClusterStore(db);
    const result = clusterIssues(repo.slug, issueStore.listIssues(repo.slug), loaded.config);
    for (const issue of result.fingerprintsUpdated) issueStore.upsert(issue);
    clusterStore.clear(repo.slug);
    for (const item of result.clusters) clusterStore.upsert(item.cluster, item.members);
    if (!loaded.json) console.log(`Created ${result.clusters.length} issue clusters for ${repo.slug}.`);
  } finally {
    db.close();
  }
}
