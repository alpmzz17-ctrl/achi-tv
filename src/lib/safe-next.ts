/** Only same-site relative paths are allowed as post-login redirects (prevents open redirects). */
export function safeNext(next: string | undefined | null, fallback = "/"): string {
  if (!next || typeof next !== "string") return fallback;
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  if (/[\r\n]/.test(next)) return fallback;
  return next;
}
