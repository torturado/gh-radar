import { openDb } from "../../store/db.js";
import { PullRequestStore } from "../../store/pr-store.js";
import { loadConfig } from "../../config/config-loader.js";
import { parseRepoSlug } from "../../domain/repo.js";
import { scorePullRequestRisk } from "../../analysis/pr-risk.js";

export async function runPrRisk(repoInput: string, options: any): Promise<void> {
  const repo = parseRepoSlug(repoInput);
  const loaded = loadConfig(options);
  const db = openDb(loaded.dbPath);
  try {
    const store = new PullRequestStore(db);
    for (const pr of store.list(repo.slug)) {
      const scored = scorePullRequestRisk({ ...pr, priorAuthorPrs: store.authorsBefore(repo.slug, pr.user_login, pr.created_at), linkedCriticalIssue: /(critical|security|regression|outage|sev)/i.test(`${pr.title}\n${pr.body}`) });
      store.upsert({ ...pr, risk_score: scored.risk_score, risk_label: scored.risk_label, risk_reasons_json: JSON.stringify(scored.reasons) });
    }
    if (!loaded.json) console.log(`Scored PR risk for ${repo.slug}.`);
  } finally {
    db.close();
  }
}
