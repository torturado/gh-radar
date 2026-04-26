import type { IssueRecord } from "../domain/issue.js";
import type { IssueFingerprint } from "../github/types.js";

export function regressionScore(issues: IssueRecord[], fingerprints: Map<number, IssueFingerprint>, now = new Date()): number {
  const recent = issues.filter((issue) => now.getTime() - new Date(issue.created_at).getTime() <= 7 * 24 * 60 * 60 * 1000).length;
  const issueCountRecent = Math.min(1, recent / 5);
  const versions = new Map<string, number>();
  const stacks = new Map<string, number>();
  for (const issue of issues) {
    const fp = fingerprints.get(issue.number);
    for (const version of fp?.versions ?? []) versions.set(version, (versions.get(version) ?? 0) + 1);
    for (const frame of [...(fp?.stackFrames ?? []), ...(fp?.errorSignatures ?? [])]) stacks.set(frame, (stacks.get(frame) ?? 0) + 1);
  }
  const sharedVersionScore = Math.min(1, Math.max(0, ...versions.values()) / Math.max(1, issues.length));
  const sharedStacktraceScore = Math.min(1, Math.max(0, ...stacks.values()) / Math.max(1, issues.length));
  const times = issues.map((issue) => new Date(issue.created_at).getTime()).sort((a, b) => a - b);
  const temporalBurstScore = times.length >= 3 && times.at(-1)! - times[0]! <= 72 * 60 * 60 * 1000 ? 1 : 0;
  return issueCountRecent * 0.35 + sharedVersionScore * 0.25 + sharedStacktraceScore * 0.25 + temporalBurstScore * 0.15;
}

export function hasRegressionCue(issues: IssueRecord[]): boolean {
  return issues.some((issue) => /(regression|worked before|used to work|after upgrade|since upgrading|broke in)/i.test(`${issue.title}\n${issue.body}`));
}
