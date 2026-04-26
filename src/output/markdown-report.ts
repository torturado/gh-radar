import type { ReportData } from "../domain/report.js";
import { safeJsonParse } from "../util/json.js";
import { renderSummaryIssueDraft } from "./draft-issue.js";
import { escapeMarkdown, shortExcerpt } from "./markdown-safe.js";

export function renderMarkdownReport(data: ReportData): string {
  const highPriority = data.clusters.filter((cluster) => cluster.is_regression || cluster.members.length >= 3);
  const regressions = data.clusters.filter((cluster) => cluster.is_regression);
  const highRiskPrs = data.prs.filter((pr) => pr.risk_label !== "Low");
  return [
    `# gh-radar report for ${escapeMarkdown(data.repo)}`,
    "",
    "## Summary",
    "",
    `- Generated at: ${data.generatedAt}`,
    `- Duplicate clusters: ${data.clusters.length}`,
    `- Potential regressions: ${regressions.length}`,
    `- Medium/high-risk PRs: ${highRiskPrs.length}`,
    "",
    "## API budget",
    "",
    `- REST request count: ${data.apiBudget.restRequests}`,
    `- Mutation count: ${data.apiBudget.mutationCount}`,
    `- 304 count: ${data.apiBudget.notModifiedCount}`,
    `- Current remaining: ${data.apiBudget.remaining ?? "unknown"}`,
    `- Reset: ${data.apiBudget.reset ?? "unknown"}`,
    `- Degraded mode: ${data.apiBudget.degraded ? "true" : "false"}`,
    data.apiBudget.skippedWork.length ? `- Skipped work: ${data.apiBudget.skippedWork.map(escapeMarkdown).join("; ")}` : "- Skipped work: none",
    "",
    "## Analysis mode",
    "",
    `Analysis degraded: ${data.apiBudget.degraded ? "true" : "false"}`,
    "",
    "## High-priority clusters",
    "",
    renderClusters(highPriority),
    "",
    "## Likely duplicate clusters",
    "",
    renderClusters(data.clusters),
    "",
    "## Potential regressions",
    "",
    renderClusters(regressions),
    "",
    "## Incomplete issue reports",
    "",
    incompleteIssues(data),
    "",
    "## High-risk PRs",
    "",
    renderPrs(highRiskPrs),
    "",
    "## Suggested community actions",
    "",
    "- Review duplicate clusters manually before commenting anywhere.",
    "- Use drafts only as neutral evidence summaries.",
    "- Ask for maintainer confirmation when regression signals are plausible.",
    "",
    "## Drafts",
    "",
    data.clusters.slice(0, 3).map((cluster) => renderSummaryIssueDraft(cluster, cluster.issues)).join("\n"),
    "",
    "## Limitations",
    "",
    "- REST-only analysis.",
    "- Comments are not hydrated by default.",
    "- Maintainer-response and new-contributor signals are approximate.",
    "- No GitHub mutations are implemented.",
    "",
    "## Appendix: methodology",
    "",
    "Issues are normalized, fingerprinted, compared with deterministic weighted similarity, clustered by connected components, and scored for canonical quality and regression signals. PR risk is a transparent weighted sum over diff size, sensitive paths, tests, dependency changes, local author history, linked critical issues, and checks state.",
    ""
  ].join("\n");
}

function renderClusters(clusters: ReportData["clusters"]): string {
  if (!clusters.length) return "_None found._";
  return clusters.map((cluster) => {
    const canonical = cluster.issues.find((issue) => issue.number === cluster.canonical_number);
    return [
      `### ${escapeMarkdown(cluster.id)}`,
      "",
      `- Canonical: ${canonical ? `[#${canonical.number} ${escapeMarkdown(canonical.title)}](${canonical.html_url})` : `#${cluster.canonical_number}`}`,
      `- Members: ${cluster.members.length}`,
      `- Similarity: ${cluster.score.toFixed(2)}`,
      `- Regression score: ${cluster.regression_score.toFixed(2)}`,
      `- Potential regression: ${cluster.is_regression ? "true" : "false"}`,
      `- Signal: ${shortExcerpt(cluster.summary)}`,
      ""
    ].join("\n");
  }).join("\n");
}

function renderPrs(prs: ReportData["prs"]): string {
  if (!prs.length) return "_None found._";
  return prs.map((pr) => {
    const reasons = safeJsonParse<string[]>(pr.risk_reasons_json, []);
    return [
      `### [#${pr.number} ${escapeMarkdown(pr.title)}](${pr.html_url})`,
      "",
      `- Risk: ${pr.risk_label} (${pr.risk_score.toFixed(2)})`,
      `- Changed files: ${pr.changed_files}`,
      `- Diff: +${pr.additions} / -${pr.deletions}`,
      reasons.length ? `- Reasons: ${reasons.map(escapeMarkdown).join("; ")}` : "- Reasons: none",
      ""
    ].join("\n");
  }).join("\n");
}

function incompleteIssues(data: ReportData): string {
  const issues = data.clusters.flatMap((cluster) => cluster.issues).filter((issue) => issue.body.length < 80).slice(0, 10);
  if (!issues.length) return "_None found._";
  return issues.map((issue) => `- [#${issue.number} ${escapeMarkdown(issue.title)}](${issue.html_url})`).join("\n");
}
