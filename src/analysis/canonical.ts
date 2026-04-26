import type { IssueRecord } from "../domain/issue.js";

export function canonicalScore(issue: IssueRecord, oldest: Date, newest: Date): number {
  const created = new Date(issue.created_at).getTime();
  const span = Math.max(1, newest.getTime() - oldest.getTime());
  const ageScore = 1 - (created - oldest.getTime()) / span;
  const bodyCompleteness = Math.min(1, issue.body.length / 800);
  const reproductionSignal = /(repro|reproduce|steps|expected|actual|minimal|command)/i.test(issue.body) ? 1 : 0;
  const reactionsCommentsSignal = Math.min(1, (issue.comments + issue.reactions) / 10);
  const maintainerResponseSignal = 0;
  const inboundReferenceSignal = (issue.body.match(/#\d+/g) ?? []).length > 0 ? 0.5 : 0;
  return ageScore * 0.25 + bodyCompleteness * 0.25 + reproductionSignal * 0.2 + reactionsCommentsSignal * 0.15 + maintainerResponseSignal * 0.05 + inboundReferenceSignal * 0.1;
}

export function chooseCanonical(issues: IssueRecord[]): IssueRecord {
  const dates = issues.map((issue) => new Date(issue.created_at));
  const oldest = new Date(Math.min(...dates.map((date) => date.getTime())));
  const newest = new Date(Math.max(...dates.map((date) => date.getTime())));
  return [...issues].sort((a, b) => canonicalScore(b, oldest, newest) - canonicalScore(a, oldest, newest) || a.number - b.number)[0]!;
}
