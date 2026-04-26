export type RepoSlug = {
  owner: string;
  repo: string;
  slug: string;
};

export function parseRepoSlug(input: string): RepoSlug {
  const match = /^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)$/.exec(input);
  if (!match) throw new Error(`Invalid repo slug "${input}". Expected owner/repo.`);
  return { owner: match[1]!, repo: match[2]!, slug: `${match[1]}/${match[2]}` };
}
