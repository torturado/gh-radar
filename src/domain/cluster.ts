export type ClusterRecord = {
  repo: string;
  id: string;
  kind: "issues";
  canonical_number: number;
  score: number;
  regression_score: number;
  is_regression: 0 | 1;
  summary: string;
  created_at: string;
  updated_at: string;
};

export type ClusterMemberRecord = {
  repo: string;
  cluster_id: string;
  item_kind: "issue";
  item_number: number;
  similarity: number;
};
