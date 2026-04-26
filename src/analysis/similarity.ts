import type { IssueFingerprint } from "../github/types.js";

function setScore(a: string[], b: string[]): number {
  if (!a.length || !b.length) return 0;
  const sa = new Set(a);
  const sb = new Set(b);
  const intersection = [...sa].filter((item) => sb.has(item)).length;
  const union = new Set([...sa, ...sb]).size;
  const jaccard = union ? intersection / union : 0;
  const cosine = intersection / Math.sqrt(sa.size * sb.size);
  return (jaccard + cosine) / 2;
}

function exactScore(a: string[], b: string[]): number {
  if (!a.length || !b.length) return 0;
  return [...new Set(a)].some((item) => new Set(b).has(item)) ? setScore(a, b) : 0;
}

export function issueSimilarity(a: IssueFingerprint, b: IssueFingerprint): number {
  return (
    setScore(a.titleTokens, b.titleTokens) * 0.25 +
    setScore(a.bodyTokens, b.bodyTokens) * 0.2 +
    exactScore([...a.stackFrames, ...a.errorSignatures], [...b.stackFrames, ...b.errorSignatures]) * 0.25 +
    exactScore(a.versions, b.versions) * 0.15 +
    exactScore(a.commands, b.commands) * 0.1 +
    exactScore(a.platforms, b.platforms) * 0.05
  );
}

export function sharesStrongSignal(a: IssueFingerprint, b: IssueFingerprint): boolean {
  const signals: Array<[string[], string[]]> = [
    [[...a.stackFrames, ...a.errorSignatures], [...b.stackFrames, ...b.errorSignatures]],
    [a.commands, b.commands],
    [a.versions, b.versions],
    [a.titleTokens, b.titleTokens]
  ];
  return signals.some(([left, right]) => left.some((item) => right.includes(item)));
}
