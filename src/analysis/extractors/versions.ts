export function extractVersions(input: string): string[] {
  return [...new Set(input.match(/\bv?\d+\.\d+\.\d+(?:[-+][\w.-]+)?\b/g) ?? [])].slice(0, 20);
}
