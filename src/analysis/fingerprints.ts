import type { IssueFingerprint } from "../github/types.js";
import type { IssueRecord } from "../domain/issue.js";
import { tokenize } from "./normalize.js";
import { extractCommands } from "./extractors/commands.js";
import { extractErrorSignatures } from "./extractors/errors.js";
import { extractPlatforms } from "./extractors/platform.js";
import { extractStackFrames } from "./extractors/stacktrace.js";
import { extractVersions } from "./extractors/versions.js";

export function extractPackages(input: string): string[] {
  const packages = new Set<string>();
  for (const match of input.matchAll(/(?:package|module|dependency)\s+(@?[\w.-]+\/?[\w.-]*)/gi)) packages.add(match[1]!);
  for (const match of input.matchAll(/\b(@[\w.-]+\/[\w.-]+)\b/g)) packages.add(match[1]!);
  return [...packages].slice(0, 20);
}

export function fingerprintIssue(issue: Pick<IssueRecord, "title" | "body">): IssueFingerprint {
  const text = `${issue.title}\n${issue.body}`;
  return {
    titleTokens: tokenize(issue.title),
    bodyTokens: tokenize(issue.body),
    errorSignatures: extractErrorSignatures(text),
    stackFrames: extractStackFrames(text),
    versions: extractVersions(text),
    platforms: extractPlatforms(text),
    commands: extractCommands(text),
    packages: extractPackages(text)
  };
}
