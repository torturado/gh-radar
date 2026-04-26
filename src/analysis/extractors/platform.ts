export function extractPlatforms(input: string): string[] {
  const platforms = ["windows", "macos", "darwin", "linux", "ubuntu", "debian", "android", "ios", "node", "bun", "deno"];
  const lower = input.toLowerCase();
  return platforms.filter((platform) => new RegExp(`\\b${platform}\\b`).test(lower));
}
