import type { ClusterMemberRecord, ClusterRecord } from "../domain/cluster.js";
import type { IssueRecord } from "../domain/issue.js";
import type { GhRadarConfig } from "../config/schema.js";
import { sha256 } from "../util/hashing.js";
import { normalizeText } from "./normalize.js";
import { fingerprintIssue } from "./fingerprints.js";
import { issueSimilarity, sharesStrongSignal } from "./similarity.js";
import { chooseCanonical } from "./canonical.js";
import { regressionScore, hasRegressionCue } from "./regression.js";
import { synthesizeRepro } from "./repro-synthesis.js";

export type ClusterResult = {
  issues: IssueRecord[];
  fingerprintsUpdated: IssueRecord[];
  clusters: Array<{ cluster: ClusterRecord; members: ClusterMemberRecord[] }>;
};

class UnionFind {
  private parent = new Map<number, number>();
  find(x: number): number {
    const p = this.parent.get(x) ?? x;
    if (p === x) return x;
    const root = this.find(p);
    this.parent.set(x, root);
    return root;
  }
  union(a: number, b: number): void {
    this.parent.set(this.find(b), this.find(a));
  }
}

export function clusterIssues(repo: string, input: IssueRecord[], config: GhRadarConfig): ClusterResult {
  const issues = input.map((issue) => {
    const fp = fingerprintIssue(issue);
    return {
      ...issue,
      title_norm: normalizeText(issue.title),
      body_hash: sha256(issue.body),
      fingerprint_json: JSON.stringify(fp)
    };
  });
  const fpMap = new Map(issues.map((issue) => [issue.number, JSON.parse(issue.fingerprint_json!) as ReturnType<typeof fingerprintIssue>]));
  const uf = new UnionFind();
  const sim = new Map<string, number>();
  for (let i = 0; i < issues.length; i++) {
    for (let j = i + 1; j < issues.length; j++) {
      const a = issues[i]!;
      const b = issues[j]!;
      const afp = fpMap.get(a.number)!;
      const bfp = fpMap.get(b.number)!;
      if (!sharesStrongSignal(afp, bfp)) continue;
      const score = issueSimilarity(afp, bfp);
      if (score >= config.analysis.duplicate_threshold) {
        uf.union(a.number, b.number);
        sim.set(`${a.number}:${b.number}`, score);
      }
    }
  }
  const groups = new Map<number, IssueRecord[]>();
  for (const issue of issues) {
    const root = uf.find(issue.number);
    groups.set(root, [...(groups.get(root) ?? []), issue]);
  }
  const now = new Date().toISOString();
  const clusters = [...groups.values()]
    .filter((group) => group.length >= 2)
    .map((group) => {
      const canonical = chooseCanonical(group);
      const regScore = regressionScore(group, fpMap);
      const burst = regScore >= config.analysis.regression_threshold && group.length >= 3 && hasRegressionCue(group);
      const id = `issue-${canonical.number}`;
      const summary = synthesizeRepro(group, fpMap) || `Likely duplicate reports around: ${canonical.title}`;
      const cluster: ClusterRecord = {
        repo,
        id,
        kind: "issues",
        canonical_number: canonical.number,
        score: Math.max(...group.map((a) => Math.max(...group.filter((b) => b.number !== a.number).map((b) => sim.get(`${Math.min(a.number, b.number)}:${Math.max(a.number, b.number)}`) ?? 0)))),
        regression_score: regScore,
        is_regression: burst ? 1 : 0,
        summary,
        created_at: now,
        updated_at: now
      };
      const members = group.map((issue) => ({
        repo,
        cluster_id: id,
        item_kind: "issue" as const,
        item_number: issue.number,
        similarity: issue.number === canonical.number ? 1 : (sim.get(`${Math.min(issue.number, canonical.number)}:${Math.max(issue.number, canonical.number)}`) ?? cluster.score)
      }));
      return { cluster, members };
    });
  return { issues, fingerprintsUpdated: issues, clusters };
}
