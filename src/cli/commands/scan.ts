import { runSync } from "./sync.js";
import { runCluster } from "./cluster.js";
import { runPrRisk } from "./pr-risk.js";
import { runReport } from "./report.js";

export async function runScan(repo: string, options: any): Promise<void> {
  await runSync(repo, options);
  await runCluster(repo, { ...options, kind: "issues" });
  await runPrRisk(repo, options);
  await runReport(repo, options);
}
