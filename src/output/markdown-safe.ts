export function escapeMarkdown(input: string): string {
  return input
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
    .replace(/[<>]/g, "")
    .replace(/([\\`*_{}\[\]()#+.!|])/g, "\\$1")
    .replace(/\r?\n/g, " ")
    .slice(0, 300);
}

export function shortExcerpt(input: string, length = 180): string {
  const text = escapeMarkdown(input).trim();
  return text.length > length ? `${text.slice(0, length)}...` : text;
}
