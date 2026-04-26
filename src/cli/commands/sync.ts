import { openDb } from "../../store/db.js";
import { IssueStore } from "../../store/issue-store.js";
import { PullRequestStore } from "../../store/pr-store.js";
import { SyncStateStore } from "../../store/sync-state-store.js";
import { ApiUsageStore } from "../../store/api-usage-store.js";
import { GitHubRestClient } from "../../github/rest-client.js";
import { loadConfig } from "../../config/config-loader.js";
import { parseRepoSlug } from "../../domain/repo.js";

export async function runSync(repoInput: string, options: any): Promise<void> {
  const repo = parseRepoSlug(repoInput);
  const loaded = loadConfig({ ...options, since: options.since });
  const db = openDb(loaded.dbPath);
  try {
    if (!process.env.GITHUB_TOKEN) console.warn("GITHUB_TOKEN is not set; unauthenticated public reads are rate-limited.");
    const issueStore = new IssueStore(db);
    const prStore = new PullRequestStore(db);
    const client = new GitHubRestClient(
      loaded.config,
      new ApiUsageStore(db),
      new SyncStateStore(db),
      repo.slug,
      (message) => {
        if (!loaded.json) console.error(`[sync] ${message}`);
      }
    );
    const result = await client.sync(loaded.config);
    for (const issue of result.issues) issueStore.upsert(issue);
    for (const pr of result.prs) prStore.upsert(pr);
    if (!loaded.json) console.log(`Synced ${result.issues.length} issues and ${result.prs.length} PRs for ${repo.slug}.`);
  } finally {
    db.close();
  }
}
