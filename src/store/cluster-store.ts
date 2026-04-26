import type Database from "better-sqlite3";
import type { ClusterMemberRecord, ClusterRecord } from "../domain/cluster.js";

export class ClusterStore {
  constructor(private readonly db: Database.Database) {}

  clear(repo: string): void {
    this.db.prepare("delete from cluster_members where repo = ?").run(repo);
    this.db.prepare("delete from clusters where repo = ?").run(repo);
  }

  upsert(cluster: ClusterRecord, members: ClusterMemberRecord[]): void {
    const tx = this.db.transaction(() => {
      this.db.prepare(`
        insert into clusters(repo, id, kind, canonical_number, score, regression_score, is_regression, summary, created_at, updated_at)
        values (@repo, @id, @kind, @canonical_number, @score, @regression_score, @is_regression, @summary, @created_at, @updated_at)
        on conflict(repo, id) do update set kind=excluded.kind, canonical_number=excluded.canonical_number, score=excluded.score,
          regression_score=excluded.regression_score, is_regression=excluded.is_regression, summary=excluded.summary, updated_at=excluded.updated_at
      `).run(cluster);
      const stmt = this.db.prepare(`
        insert into cluster_members(repo, cluster_id, item_kind, item_number, similarity)
        values (@repo, @cluster_id, @item_kind, @item_number, @similarity)
        on conflict(repo, cluster_id, item_kind, item_number) do update set similarity=excluded.similarity
      `);
      for (const member of members) stmt.run(member);
    });
    tx();
  }

  list(repo: string): Array<ClusterRecord & { members: ClusterMemberRecord[] }> {
    const clusters = this.db.prepare("select * from clusters where repo = ? order by score desc, canonical_number asc").all(repo) as ClusterRecord[];
    const members = this.db.prepare("select * from cluster_members where repo = ? order by cluster_id, item_number").all(repo) as ClusterMemberRecord[];
    return clusters.map((cluster) => ({ ...cluster, members: members.filter((m) => m.cluster_id === cluster.id) }));
  }
}
