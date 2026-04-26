import type { IssueRecord } from "../domain/issue.js";
import type { ClusterRecord } from "../domain/cluster.js";
import { escapeMarkdown, shortExcerpt } from "./markdown-safe.js";

export function renderSummaryIssueDraft(cluster: ClusterRecord, issues: IssueRecord[]): string {
  const canonical = issues.find((issue) => issue.number === cluster.canonical_number) ?? issues[0];
  return [
    `# Possible duplicate cluster summary: ${escapeMarkdown(cluster.id)}`,
    "",
    "maintainer confirmation needed.",
    "",
    "This is a neutral community synthesis based on locally observed public issue data. It may be incomplete.",
    "",
    `Canonical candidate: [#${canonical?.number} ${escapeMarkdown(canonical?.title ?? "")}](${canonical?.html_url ?? ""})`,
    "",
    "Related reports:",
    ...issues.map((issue) => `- [#${issue.number} ${escapeMarkdown(issue.title)}](${issue.html_url}) - ${shortExcerpt(issue.body, 120)}`),
    "",
    "Shared signal:",
    "",
    shortExcerpt(cluster.summary, 220),
    ""
  ].join("\n");
}
