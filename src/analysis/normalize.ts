export function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]+)`/g, " $1 ")
    .replace(/https?:\/\/\S+/g, " url ")
    .replace(/[A-Za-z]:?\/?[\w.-]+(?:\/[\w.-]+)+/g, " PATH ")
    .replace(/\bv?\d+\.\d+\.\d+(?:[-+][\w.-]+)?\b/g, " version ")
    .replace(/[#>*_[\]()]/g, " ")
    .replace(/[^\w\s./:-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function tokenize(input: string): string[] {
  const stop = new Set(["the", "a", "an", "and", "or", "to", "in", "on", "for", "of", "with", "is", "are", "it", "this", "that"]);
  return normalizeText(input).split(" ").filter((token) => token.length > 2 && !stop.has(token));
}
