export type IssueRecord = {
  repo: string;
  number: number;
  kind: "issue" | "pull_request";
  is_pull_request: 0 | 1;
  title: string;
  body: string;
  state: string;
  user_login: string;
  html_url: string;
  created_at: string;
  updated_at: string;
  comments: number;
  reactions: number;
  title_norm?: string;
  body_hash?: string;
  fingerprint_json?: string;
};
