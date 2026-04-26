import type Database from "better-sqlite3";

export type SyncState = {
  repo: string;
  resource: string;
  etag?: string | null;
  last_status?: number | null;
  last_synced_at: string;
  payload_json?: string | null;
};

export class SyncStateStore {
  constructor(private readonly db: Database.Database) {}

  get(repo: string, resource: string): SyncState | undefined {
    return this.db.prepare("select * from sync_state where repo = ? and resource = ?").get(repo, resource) as SyncState | undefined;
  }

  upsert(state: SyncState): void {
    this.db.prepare(`
      insert into sync_state(repo, resource, etag, last_status, last_synced_at, payload_json)
      values (@repo, @resource, @etag, @last_status, @last_synced_at, @payload_json)
      on conflict(repo, resource) do update set etag=excluded.etag, last_status=excluded.last_status,
        last_synced_at=excluded.last_synced_at, payload_json=excluded.payload_json
    `).run(state);
  }
}
