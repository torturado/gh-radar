import type { ClusterMemberRecord, ClusterRecord } from "./cluster.js";
import type { IssueRecord } from "./issue.js";
import type { PullRequestRecord } from "./pull-request.js";

export type ApiBudget = {
  restRequests: number;
  mutationCount: 0;
  notModifiedCount: number;
  remaining?: number;
  reset?: string;
  degraded: boolean;
  skippedWork: string[];
};

export type ReportData = {
  repo: string;
  generatedAt: string;
  clusters: Array<ClusterRecord & { members: ClusterMemberRecord[]; issues: IssueRecord[] }>;
  prs: PullRequestRecord[];
  apiBudget: ApiBudget;
};
