export function parseTimeWindow(input: string, now = new Date()): Date {
  const rel = /^(\d+)([hd])$/.exec(input);
  if (rel) {
    const amount = Number(rel[1]);
    const ms = rel[2] === "h" ? amount * 60 * 60 * 1000 : amount * 24 * 60 * 60 * 1000;
    return new Date(now.getTime() - ms);
  }
  const parsed = new Date(input);
  if (!Number.isNaN(parsed.getTime())) return parsed;
  throw new Error(`Invalid time window "${input}". Use 24h, 7d, or an ISO date.`);
}
