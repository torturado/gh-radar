import type Database from "better-sqlite3";
import type { PullRequestRecord } from "../domain/pull-request.js";

export class PullRequestStore {
  constructor(private readonly db: Database.Database) {}

  upsert(pr: PullRequestRecord): void {
    this.db.prepare(`
      insert into pull_requests(repo, number, title, body, state, user_login, html_url, created_at, updated_at, merged_at, additions, deletions, changed_files, file_paths_json, checks_state, risk_score, risk_label, risk_reasons_json)
      values (@repo, @number, @title, @body, @state, @user_login, @html_url, @created_at, @updated_at, @merged_at, @additions, @deletions, @changed_files, @file_paths_json, @checks_state, @risk_score, @risk_label, @risk_reasons_json)
      on conflict(repo, number) do update set
        title=excluded.title, body=excluded.body, state=excluded.state, user_login=excluded.user_login, html_url=excluded.html_url,
        created_at=excluded.created_at, updated_at=excluded.updated_at, merged_at=excluded.merged_at, additions=excluded.additions,
        deletions=excluded.deletions, changed_files=excluded.changed_files, file_paths_json=excluded.file_paths_json,
        checks_state=excluded.checks_state, risk_score=excluded.risk_score, risk_label=excluded.risk_label, risk_reasons_json=excluded.risk_reasons_json
    `).run(pr);
  }

  list(repo: string): PullRequestRecord[] {
    return this.db.prepare("select * from pull_requests where repo = ? order by risk_score desc, updated_at desc").all(repo) as PullRequestRecord[];
  }

  authorsBefore(repo: string, author: string, before: string): number {
    const row = this.db.prepare("select count(*) as count from pull_requests where repo = ? and user_login = ? and created_at < ?").get(repo, author, before) as { count: number };
    return row.count;
  }
}
