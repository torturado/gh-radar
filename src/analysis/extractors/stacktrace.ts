export function extractStackFrames(input: string): string[] {
  const frames = new Set<string>();
  for (const line of input.split(/\r?\n/)) {
    const trimmed = line.trim();
    const js = /at\s+([\w$.<>]+)\s+\(([^)]+):\d+:\d+\)/.exec(trimmed) ?? /at\s+([^ ]+):\d+:\d+/.exec(trimmed);
    const py = /File "([^"]+)", line \d+, in ([\w_<>]+)/.exec(trimmed);
    if (js) frames.add(js.slice(1, 3).filter(Boolean).join("@"));
    if (py) frames.add(`${py[2]}@${py[1]}`);
  }
  return [...frames].slice(0, 20);
}
