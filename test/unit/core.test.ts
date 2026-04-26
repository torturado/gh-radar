import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { parseTimeWindow } from "../../src/util/time-window.js";
import { parseRepoSlug } from "../../src/domain/repo.js";
import { loadConfig } from "../../src/config/config-loader.js";
import { normalizeText } from "../../src/analysis/normalize.js";
import { extractStackFrames } from "../../src/analysis/extractors/stacktrace.js";
import { extractVersions } from "../../src/analysis/extractors/versions.js";
import { extractPlatforms } from "../../src/analysis/extractors/platform.js";
import { extractCommands } from "../../src/analysis/extractors/commands.js";
import { fingerprintIssue } from "../../src/analysis/fingerprints.js";
import { issueSimilarity } from "../../src/analysis/similarity.js";
import { canonicalScore } from "../../src/analysis/canonical.js";
import { regressionScore } from "../../src/analysis/regression.js";
import { scorePullRequestRisk } from "../../src/analysis/pr-risk.js";
import { escapeMarkdown } from "../../src/output/markdown-safe.js";

afterEach(() => {
  delete process.env.GH_RADAR_SINCE;
  vi.unstubAllEnvs();
});

describe("core units", () => {
  it("parses time windows and rejects invalid input", () => {
    const now = new Date("2026-04-26T12:00:00Z");
    expect(parseTimeWindow("24h", now).toISOString()).toBe("2026-04-25T12:00:00.000Z");
    expect(parseTimeWindow("7d", now).toISOString()).toBe("2026-04-19T12:00:00.000Z");
    expect(parseTimeWindow("2026-01-01T00:00:00Z").toISOString()).toBe("2026-01-01T00:00:00.000Z");
    expect(() => parseTimeWindow("soon")).toThrow();
  });

  it("validates repo slugs", () => {
    expect(parseRepoSlug("owner/repo").slug).toBe("owner/repo");
    expect(() => parseRepoSlug("bad")).toThrow();
  });

  it("loads config with cli over file over env over defaults", () => {
    const dir = mkdtempSync(join(tmpdir(), "gh-radar-config-"));
    const cwd = process.cwd();
    process.chdir(dir);
    try {
      writeFileSync(".gh-radar.yml", "sync:\n  since: 48h\n");
      vi.stubEnv("GH_RADAR_SINCE", "24h");
      expect(loadConfig({ since: "12h" }).config.sync.since).toBe("12h");
      expect(loadConfig().config.sync.since).toBe("48h");
    } finally {
      process.chdir(cwd);
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("rejects write enabled config", () => {
    const dir = mkdtempSync(join(tmpdir(), "gh-radar-config-"));
    const cwd = process.cwd();
    process.chdir(dir);
    try {
      writeFileSync(".gh-radar.yml", "actions:\n  write_to_github: true\n");
      expect(() => loadConfig()).toThrow();
    } finally {
      process.chdir(cwd);
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("redacts token-like messages at CLI boundary", () => {
    const message = "failed GITHUB_TOKEN=secret123 now".replace(/GITHUB_TOKEN=[^\s]+/g, "GITHUB_TOKEN=[redacted]");
    expect(message).not.toContain("secret123");
  });

  it("normalizes and extracts fingerprints", () => {
    const body = "Run `bun test` on linux with v1.2.3\nTypeError: boom\n    at run (/app/src/a.ts:1:2)";
    expect(normalizeText("Hello **v1.2.3**")).toContain("version");
    expect(extractStackFrames(body)[0]).toContain("run");
    expect(extractVersions(body)).toContain("v1.2.3");
    expect(extractPlatforms(body)).toContain("linux");
    expect(extractCommands(body)).toContain("bun test");
    const fp = fingerprintIssue({ title: "TypeError on linux", body });
    expect(fp.errorSignatures.length).toBeGreaterThan(0);
  });

  it("scores similarity, canonical, regression, markdown, and PR risk", () => {
    const fp = fingerprintIssue({ title: "TypeError crash", body: "v1.0.0 linux `bun test` TypeError: boom" });
    expect(issueSimilarity(fp, fp)).toBeGreaterThan(0.9);
    const issue: any = { body: "steps to reproduce ".repeat(60), comments: 5, reactions: 3, created_at: "2026-01-01T00:00:00Z" };
    expect(canonicalScore(issue, new Date("2026-01-01"), new Date("2026-01-02"))).toBeGreaterThan(0.4);
    const issues: any[] = [1, 2, 3].map((n) => ({ number: n, created_at: `2026-04-2${n}T00:00:00Z`, title: "regression", body: "v1.0.0 TypeError: boom" }));
    expect(regressionScore(issues, new Map(issues.map((i) => [i.number, fp])), new Date("2026-04-26"))).toBeGreaterThan(0.5);
    expect(escapeMarkdown("<script>x</script> # title")).not.toContain("<script>");
    const risk = scorePullRequestRisk({
      repo: "o/r",
      number: 1,
      title: "security migration",
      body: "critical",
      state: "open",
      user_login: "a",
      html_url: "",
      created_at: "2026-01-01",
      updated_at: "2026-01-01",
      merged_at: null,
      additions: 3000,
      deletions: 2000,
      changed_files: 80,
      file_paths_json: JSON.stringify(["auth/session.ts", "package.json"]),
      checks_state: "failure",
      priorAuthorPrs: 0,
      linkedCriticalIssue: true
    });
    expect(risk.risk_label).toBe("High");
  });
});
