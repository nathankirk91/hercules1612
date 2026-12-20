const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

function firstHeaderValue(value: string | null): string | null {
  const first = value?.split(",")[0]?.trim();
  return first || null;
}

/**
 * Public origin for this request. Prefers Vercel/proxy forwarded headers so
 * Preview and Production hosts match the browser Origin.
 */
export function expectedRequestOrigin(request: Request): string | null {
  const url = new URL(request.url);
  const host =
    firstHeaderValue(request.headers.get("x-forwarded-host")) ??
    firstHeaderValue(request.headers.get("host")) ??
    url.host;
  if (!host) {
    return null;
  }
  const protoHeader = firstHeaderValue(
    request.headers.get("x-forwarded-proto"),
  );
  const proto = (protoHeader || url.protocol.replace(":", "")).toLowerCase();
  return `${proto}://${host}`;
}

function originFromReferer(referer: string): string | null {
  try {
    return new URL(referer).origin;
  } catch {
    return null;
  }
}

/** True for safe methods, or when Origin/Referer matches this app's origin. */
export function isSameOriginMutation(request: Request): boolean {
  if (!MUTATING_METHODS.has(request.method.toUpperCase())) {
    return true;
  }

  const expected = expectedRequestOrigin(request);
  if (!expected) {
    return false;
  }

  const origin = request.headers.get("origin")?.trim();
  if (origin) {
    return origin === expected;
  }

  const referer = request.headers.get("referer")?.trim();
  if (referer) {
    return originFromReferer(referer) === expected;
  }

  return false;
}

export function assertSameOriginMutation(request: Request): void {
  if (!isSameOriginMutation(request)) {
    throw new Response("Forbidden", { status: 403 });
  }
}
