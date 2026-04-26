import type { IssueRecord } from "../domain/issue.js";
import type { IssueFingerprint } from "../github/types.js";

function top(items: string[]): string | undefined {
  const counts = new Map<string, number>();
  for (const item of items) counts.set(item, (counts.get(item) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
}

export function synthesizeRepro(issues: IssueRecord[], fingerprints: Map<number, IssueFingerprint>): string {
  if (issues.length < 5) return "";
  const fps = issues.flatMap((issue) => fingerprints.get(issue.number) ? [fingerprints.get(issue.number)!] : []);
  const version = top(fps.flatMap((fp) => fp.versions));
  const platform = top(fps.flatMap((fp) => fp.platforms));
  const command = top(fps.flatMap((fp) => fp.commands));
  const error = top(fps.flatMap((fp) => fp.errorSignatures));
  const frame = top(fps.flatMap((fp) => fp.stackFrames));
  return [
    "Community synthesis; maintainer confirmation needed.",
    version ? `Shared version: ${version}.` : "",
    platform ? `Shared platform: ${platform}.` : "",
    command ? `Repeated command: ${command}.` : "",
    error ? `Repeated error: ${error}.` : "",
    frame ? `Repeated stack frame: ${frame}.` : ""
  ].filter(Boolean).join(" ");
}
