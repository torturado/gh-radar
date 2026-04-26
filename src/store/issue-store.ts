import type Database from "better-sqlite3";
import type { IssueRecord } from "../domain/issue.js";

export class IssueStore {
  constructor(private readonly db: Database.Database) {}

  upsert(issue: IssueRecord): void {
    const row = {
      ...issue,
      title_norm: issue.title_norm ?? null,
      body_hash: issue.body_hash ?? null,
      fingerprint_json: issue.fingerprint_json ?? null
    };
    this.db.prepare(`
      insert into issues(repo, number, kind, is_pull_request, title, body, state, user_login, html_url, created_at, updated_at, comments, reactions, title_norm, body_hash, fingerprint_json)
      values (@repo, @number, @kind, @is_pull_request, @title, @body, @state, @user_login, @html_url, @created_at, @updated_at, @comments, @reactions, @title_norm, @body_hash, @fingerprint_json)
      on conflict(repo, number) do update set
        kind=excluded.kind, is_pull_request=excluded.is_pull_request, title=excluded.title, body=excluded.body, state=excluded.state,
        user_login=excluded.user_login, html_url=excluded.html_url, created_at=excluded.created_at, updated_at=excluded.updated_at,
        comments=excluded.comments, reactions=excluded.reactions, title_norm=excluded.title_norm, body_hash=excluded.body_hash,
        fingerprint_json=excluded.fingerprint_json
    `).run(row);
  }

  listIssues(repo: string): IssueRecord[] {
    return this.db.prepare("select * from issues where repo = ? and is_pull_request = 0 order by created_at asc, number asc").all(repo) as IssueRecord[];
  }

  listIncomplete(repo: string): IssueRecord[] {
    return this.db.prepare("select * from issues where repo = ? and is_pull_request = 0 and length(body) < 80 order by updated_at desc limit 20").all(repo) as IssueRecord[];
  }

  get(repo: string, number: number): IssueRecord | undefined {
    return this.db.prepare("select * from issues where repo = ? and number = ?").get(repo, number) as IssueRecord | undefined;
  }
}
