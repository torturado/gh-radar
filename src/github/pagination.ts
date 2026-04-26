export type Page<T> = {
  data: T[];
  headers: Record<string, string | number | undefined>;
  status: number;
};

export function nextPageFromLink(link?: string): number | undefined {
  if (!link) return undefined;
  const match = /[?&]page=(\d+)[^>]*>;\s*rel="next"/.exec(link);
  return match ? Number(match[1]) : undefined;
}
