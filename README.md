<div align="center">

# gh-radar

**A local, read-only CLI that scans GitHub issues and pull requests, persists to SQLite, clusters duplicate-looking reports, flags regressions, scores PR risk, and writes Markdown reports.**

<p>
  <a href="#features"><strong>Features</strong></a> ·
  <a href="#getting-started"><strong>Getting Started</strong></a> ·
  <a href="#usage"><strong>Usage</strong></a> ·
  <a href="#architecture"><strong>Architecture</strong></a> ·
  <a href="#limitations"><strong>Limitations</strong></a>
</p>

<p>
  <img src="https://img.shields.io/badge/status-v0.1%20read--only-informational?style=for-the-badge" alt="Status: v0.1 read-only" />
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue?style=for-the-badge" alt="License MIT" /></a>
  <img src="https://img.shields.io/badge/version-0.1.0-informational?style=for-the-badge" alt="Version 0.1.0" />
</p>

<p>
  <img src="https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Node.js-20%2B-339933?style=for-the-badge&logo=nodedotjs&logoColor=white" alt="Node.js 20+" />
  <img src="https://img.shields.io/badge/SQLite-003B57?style=for-the-badge&logo=sqlite&logoColor=white" alt="SQLite" />
  <img src="https://img.shields.io/badge/Octokit-181717?style=for-the-badge&logo=github&logoColor=white" alt="Octokit" />
</p>

</div>

---

## Overview

Maintainers drown in similar issues, noisy timelines, and risky merges. **gh-radar** pulls issue and PR data through the GitHub REST API (read-only in v0.1), stores it locally in **SQLite**, and runs heuristics to **cluster** likely duplicates, surface **regression** signals, **score PR risk**, and emit a **Markdown report** plus optional **draft** text for maintainers.

v0.1 **never writes to GitHub**—no mutation endpoints are implemented. Use output as evidence alongside human judgment, not as ground truth.

## Features

- **Scan & sync** — Ingest issues/PRs for a repo within configurable time windows; data lives in a local cache DB.
- **Clustering** — Group issues that look like duplicates so triage can merge or link threads faster.
- **Regression hints** — Flag patterns that may indicate regressions (best-effort; see limitations).
- **PR risk scoring** — Summarize change risk to prioritize review.
- **Markdown reports** — Single-file output suitable for sharing in issues or internal docs.
- **Draft helper** — Generate draft markdown from a cluster (e.g. summary) with explicit maintainer confirmation expected in copy.
- **Rate-limit aware** — Central governor: bounded concurrency, spacing, `Retry-After` and reset handling, request accounting; optional work is skipped when analysis would be degraded.

## Tech Stack

| Area | Technology |
| --- | --- |
| Runtime | Node.js ≥ 20, ESM (`"type": "module"`) |
| Language | TypeScript 5.x |
| GitHub API | `@octokit/rest` |
| Storage | `better-sqlite3` |
| CLI | `commander`, `tsx` (dev entry) |
| Config / validation | YAML, Zod |
| Build & tests | `tsup`, `vitest`, ESLint, `typescript-eslint` |

## Getting Started

### Prerequisites

- **Node.js** 20 or newer (see `engines` in `package.json`)
- **Bun** or **npm**/`pnpm`/`yarn` for installs (examples use Bun; adapt as needed)
- Optional: a **GitHub personal access token** with read access for higher rate limits

### Installation

```bash
git clone https://github.com/[OWNER]/gh-radar.git
cd gh-radar
bun install
bun run typecheck
bun run test
bun run build
```

After `bun run build`, the compiled CLI is at `dist/cli/index.js` (marked executable). You can run it directly or expose the `gh-radar` bin from `package.json` via `bun link` / `npm link` locally.

### Environment variables

| Variable | Purpose |
| --- | --- |
| `GITHUB_TOKEN` | Read-only token for practical GitHub API rate limits. Without it, anonymous public reads work but limits are tight. |
| `GH_RADAR_DB` | Override default SQLite path (see below). |

```bash
export GITHUB_TOKEN=ghp_...   # or fine-grained token with repo read
```

Default database: `${XDG_CACHE_HOME:-~/.cache}/gh-radar/gh-radar.sqlite`. Override with `--db <path>` on any command or `GH_RADAR_DB`.

Global CLI options (where supported): `--db`, `--config`, `--verbose`, `--json`.

## Usage

Development (runs TypeScript via `tsx`):

```bash
bun run dev -- scan owner/repo --since 72h --out report.md
bun run dev -- sync owner/repo --since 7d
bun run dev -- cluster owner/repo --kind issues
bun run dev -- pr-risk owner/repo
bun run dev -- report owner/repo --out report.md
bun run dev -- draft owner/repo --cluster issue-123 --type summary-issue --out draft.md
```

After a local build, replace `bun run dev --` with your installed binary, for example:

```bash
./dist/cli/index.js scan owner/repo --since 72h --out report.md
```

## Architecture

High-level layout:

```
.
├── src/
│   ├── cli/           # Commander entry and subcommands
│   ├── github/        # REST client, pagination, ETag cache, rate governor
│   ├── store/         # SQLite schema, migrations, issue/PR/cluster stores
│   ├── analysis/      # Clustering, similarity, regression, PR risk, extractors
│   ├── output/        # Markdown report and draft generation
│   ├── domain/        # Core types
│   ├── config/        # Defaults and config loading
│   └── util/          # Shared helpers
├── dist/              # Build output (after `bun run build`)
├── package.json
├── LICENSE
└── README.md
```

REST traffic is funneled through a single governor so bursts respect GitHub limits and backoff semantics.

## Limitations

- **v0.1 is REST-only.** No production GraphQL path yet.
- **Comments are not fully hydrated by default**, so maintainer-response style signals are best-effort.
- Out of scope for now: HTML dashboards, GitHub App mode, label/comment/issue mutations, LLM integrations (may appear on roadmap).

## Community use

Reports and drafts are meant to **support** maintainers with structured evidence. Drafts intentionally call for **human confirmation** before any action on GitHub.

## Scripts

| Script | Description |
| --- | --- |
| `bun run dev` | Run CLI from `src/cli/index.ts` via `tsx` |
| `bun run build` | Bundle with `tsup` and mark CLI executable |
| `bun run test` | `vitest run` |
| `bun run typecheck` | `tsc --noEmit` |
| `bun run lint` | ESLint |

## Roadmap

Possible future directions: GraphQL support, richer timeline/comment hydration, HTML dashboards, GitHub App mode, optional maintainer-approved writes, embeddings or LLM-assisted summaries.

## Contributing

Contributions are welcome. For larger behavior or API changes, open an issue first to align on scope.

## License

Distributed under the **MIT** License. See [`LICENSE`](LICENSE) for details.
