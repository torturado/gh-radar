export type ApiResponse<T> = {
  data: T;
  headers: Record<string, string | number | undefined>;
  status: number;
};

export type ApiJob<T> = {
  api: "rest" | "graphql";
  endpoint: string;
  repo: string;
  priority: "low" | "normal" | "high";
  estimatedCost: number;
  run: () => Promise<ApiResponse<T>>;
};

export type IssueFingerprint = {
  titleTokens: string[];
  bodyTokens: string[];
  errorSignatures: string[];
  stackFrames: string[];
  versions: string[];
  platforms: string[];
  commands: string[];
  packages: string[];
};

export class DegradedModeError extends Error {
  constructor(message: string, public readonly skippedWork: string[] = []) {
    super(message);
  }
}
