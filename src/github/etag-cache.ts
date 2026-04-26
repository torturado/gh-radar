import { SyncStateStore } from "../store/sync-state-store.js";

export class EtagCache {
  constructor(private readonly store: SyncStateStore, private readonly repo: string) {}

  headers(resource: string): Record<string, string> {
    const etag = this.store.get(this.repo, resource)?.etag;
    return etag ? { "if-none-match": etag } : {};
  }

  save(resource: string, status: number, headers: Record<string, string | number | undefined>, payload?: unknown): void {
    const etag = headers.etag ? String(headers.etag) : this.store.get(this.repo, resource)?.etag ?? null;
    this.store.upsert({
      repo: this.repo,
      resource,
      etag,
      last_status: status,
      last_synced_at: new Date().toISOString(),
      payload_json: payload === undefined ? null : JSON.stringify(payload)
    });
  }

  cached<T>(resource: string): T | undefined {
    const payload = this.store.get(this.repo, resource)?.payload_json;
    return payload ? JSON.parse(payload) as T : undefined;
  }
}
