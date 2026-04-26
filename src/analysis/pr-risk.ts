import type { PullRequestRecord } from "../domain/pull-request.js";

const sensitivePatterns = [
  "auth", "authentication", "session", "security", "crypto", "permission", "package.json", "bun.lock",
  "pnpm-lock.yaml", "package-lock.json", ".github/workflows", "ci", "build", "compiler", "migration",
  "migrations", "api", "public", "router", "middleware"
];

export type RiskInput = Omit<PullRequestRecord, "risk_score" | "risk_label" | "risk_reasons_json"> & {
  priorAuthorPrs?: number;
  linkedCriticalIssue?: boolean;
};

export function scorePullRequestRisk(pr: RiskInput): { risk_score: number; risk_label: "Low" | "Medium" | "High"; reasons: string[] } {
  const paths = JSON.parse(pr.file_paths_json || "[]") as string[];
  const reasons: string[] = [];
  let score = 0;
  const changedFilesScore = Math.min(0.15, pr.changed_files / 100);
  if (changedFilesScore > 0.08) reasons.push(`Touches ${pr.changed_files} files.`);
  score += changedFilesScore;
  const diffSize = pr.additions + pr.deletions;
  const diffSizeScore = Math.min(0.2, diffSize / 5000);
  if (diffSizeScore > 0.08) reasons.push(`Large diff: ${diffSize} changed lines.`);
  score += diffSizeScore;
  const sensitive = paths.filter((path) => sensitivePatterns.some((pattern) => path.toLowerCase().includes(pattern)));
  const sensitiveScore = sensitive.length ? Math.min(0.25, 0.08 + sensitive.length * 0.03) : 0;
  if (sensitive.length) reasons.push(`Sensitive paths changed: ${sensitive.slice(0, 5).join(", ")}.`);
  score += sensitiveScore;
  const hasTests = paths.some((path) => /(\.test\.|\.spec\.|__tests__|^tests\/|\/tests\/|^test\/|\/test\/)/.test(path));
  const missingTestsScore = !hasTests && diffSize > 100 ? 0.15 : 0;
  if (missingTestsScore) reasons.push("No obvious test files changed for a non-trivial diff.");
  score += missingTestsScore;
  const dependencyScore = paths.some((path) => /(package\.json|lock|pnpm-lock|bun\.lock)/.test(path)) ? 0.1 : 0;
  if (dependencyScore) reasons.push("Dependency or lockfile changes present.");
  score += dependencyScore;
  const newContributorScore = (pr.priorAuthorPrs ?? 0) === 0 ? 0.05 : 0;
  if (newContributorScore) reasons.push("Author has no prior locally synced PR history.");
  score += newContributorScore;
  const linkedCriticalIssue = pr.linkedCriticalIssue ? 0.05 : 0;
  if (linkedCriticalIssue) reasons.push("Links a critical-looking issue.");
  score += linkedCriticalIssue;
  const checksFailedScore = pr.checks_state === "failure" ? 0.05 : 0;
  if (checksFailedScore) reasons.push("Checks are failing.");
  score += checksFailedScore;
  const risk_score = Math.min(1, Number(score.toFixed(3)));
  const risk_label = risk_score >= 0.72 ? "High" : risk_score >= 0.45 ? "Medium" : "Low";
  return { risk_score, risk_label, reasons };
}
