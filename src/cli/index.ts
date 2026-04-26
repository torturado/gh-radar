#!/usr/bin/env node
import { Command } from "commander";
import { runScan } from "./commands/scan.js";
import { runSync } from "./commands/sync.js";
import { runCluster } from "./commands/cluster.js";
import { runPrRisk } from "./commands/pr-risk.js";
import { runReport } from "./commands/report.js";
import { runDraft } from "./commands/draft.js";

function addGlobals(command: Command): Command {
  return command
    .option("--db <path>")
    .option("--config <path>")
    .option("--verbose")
    .option("--json");
}

async function main(): Promise<void> {
  const program = new Command();
  program.name("gh-radar").description("Read-only GitHub radar CLI").version("0.1.0");

  addGlobals(program.command("scan <repo>"))
    .requiredOption("--out <path>")
    .option("--since <window>")
    .action((repo, options) => runScan(repo, options));

  addGlobals(program.command("sync <repo>"))
    .option("--since <window>", "time window", "7d")
    .action((repo, options) => runSync(repo, options));

  addGlobals(program.command("cluster <repo>"))
    .option("--kind <kind>", "cluster kind", "issues")
    .action((repo, options) => runCluster(repo, options));

  addGlobals(program.command("pr-risk <repo>"))
    .action((repo, options) => runPrRisk(repo, options));

  addGlobals(program.command("report <repo>"))
    .requiredOption("--out <path>")
    .action((repo, options) => runReport(repo, options));

  addGlobals(program.command("draft <repo>"))
    .requiredOption("--cluster <id>")
    .requiredOption("--type <type>")
    .requiredOption("--out <path>")
    .action((repo, options) => runDraft(repo, options));

  await program.parseAsync(process.argv);
}

main().catch((error) => {
  const message = String(error?.message ?? error).replace(/GITHUB_TOKEN=[^\s]+/g, "GITHUB_TOKEN=[redacted]");
  console.error(message);
  process.exitCode = 1;
});
