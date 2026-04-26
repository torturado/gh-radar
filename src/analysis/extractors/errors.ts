export function extractErrorSignatures(input: string): string[] {
  const signatures = new Set<string>();
  for (const match of input.matchAll(/\b([A-Z][A-Za-z]+Error|ERR_[A-Z0-9_]+|Error:\s+[^\n]{3,120})/g)) {
    signatures.add(match[1]!.trim());
  }
  return [...signatures].slice(0, 20);
}
