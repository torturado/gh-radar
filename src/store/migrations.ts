import type Database from "better-sqlite3";

const schema = `
create table if not exists schema_migrations (version integer primary key, applied_at text not null);
create table if not exists issues (repo text not null, number integer not null, kind text not null, is_pull_request integer not null default 0, title text not null, body text not null, state text not null, user_login text not null, html_url text not null, created_at text not null, updated_at text not null, comments integer not null default 0, reactions integer not null default 0, title_norm text, body_hash text, fingerprint_json text, primary key (repo, number));
create table if not exists pull_requests (repo text not null, number integer not null, title text not null, body text not null, state text not null, user_login text not null, html_url text not null, created_at text not null, updated_at text not null, merged_at text, additions integer not null default 0, deletions integer not null default 0, changed_files integer not null default 0, file_paths_json text not null default '[]', checks_state text not null default 'unknown', risk_score real not null default 0, risk_label text not null default 'Low', risk_reasons_json text not null default '[]', primary key (repo, number));
create table if not exists clusters (repo text not null, id text not null, kind text not null, canonical_number integer not null, score real not null, regression_score real not null default 0, is_regression integer not null default 0, summary text not null, created_at text not null, updated_at text not null, primary key (repo, id));
create table if not exists cluster_members (repo text not null, cluster_id text not null, item_kind text not null, item_number integer not null, similarity real not null, primary key (repo, cluster_id, item_kind, item_number));
create table if not exists sync_state (repo text not null, resource text not null, etag text, last_status integer, last_synced_at text not null, payload_json text, primary key (repo, resource));
create table if not exists api_usage (id integer primary key autoincrement, repo text not null, api text not null, endpoint text not null, method text not null, status integer not null, cost integer not null, remaining integer, reset_at text, mutation integer not null default 0, created_at text not null);
create index if not exists idx_issues_repo_updated on issues(repo, updated_at);
create index if not exists idx_issues_repo_pr_created on issues(repo, is_pull_request, created_at);
create index if not exists idx_prs_repo_updated on pull_requests(repo, updated_at);
create index if not exists idx_cluster_members_item on cluster_members(repo, item_kind, item_number);
create index if not exists idx_api_usage_repo_created on api_usage(repo, created_at);
`;

export function runMigrations(db: Database.Database): void {
  db.exec(schema);
  db.prepare("insert or ignore into schema_migrations(version, applied_at) values (?, ?)").run(1, new Date().toISOString());
}
