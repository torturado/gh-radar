export function extractCommands(input: string): string[] {
  const commands = new Set<string>();
  for (const match of input.matchAll(/`([^`\n]{3,160})`/g)) commands.add(match[1]!.trim());
  for (const line of input.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (/^(\$|>|npm|pnpm|bun|yarn|node|python|pip|cargo|go|make)\b/.test(trimmed)) {
      commands.add(trimmed.replace(/^[$>]\s*/, ""));
    }
  }
  return [...commands].slice(0, 20);
}
