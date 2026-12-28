/**
 * Resolve a notification click URL to a same-origin path.
 * Cross-origin, javascript:, and invalid values fall back to "/".
 */
export function safeNotificationClickUrl(
  raw: unknown,
  origin: string,
  fallback = "/",
): string {
  if (typeof raw !== "string") {
    return fallback;
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return fallback;
  }

  try {
    const base = new URL(origin);
    const resolved = new URL(trimmed, base);
    if (resolved.origin !== base.origin) {
      return fallback;
    }
    if (resolved.protocol !== "http:" && resolved.protocol !== "https:") {
      return fallback;
    }
    return `${resolved.pathname}${resolved.search}${resolved.hash}` || fallback;
  } catch {
    return fallback;
  }
}
