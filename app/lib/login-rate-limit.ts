export const LOGIN_RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
export const LOGIN_RATE_LIMIT_MAX_FAILURES = 8;
export const LOGIN_RATE_LIMIT_MAX_IP_FAILURES = 30;
export const LOGIN_RATE_LIMIT_MESSAGE =
  "Too many sign-in attempts. Please wait a few minutes and try again.";

type Bucket = {
  count: number;
  resetAt: number;
};

const buckets = new Map<string, Bucket>();

function firstHeaderValue(value: string | null): string | null {
  const first = value?.split(",")[0]?.trim();
  return first || null;
}

/** Best-effort client IP for serverless / Vercel. */
export function clientIpFromRequest(request: Request): string {
  return (
    firstHeaderValue(request.headers.get("x-vercel-forwarded-for")) ??
    firstHeaderValue(request.headers.get("x-forwarded-for")) ??
    firstHeaderValue(request.headers.get("x-real-ip")) ??
    "unknown"
  );
}

export function normalizeLoginEmail(email: string): string {
  return email.trim().toLowerCase();
}

function pairKey(ip: string, email: string): string {
  return `pair:${ip}|${normalizeLoginEmail(email)}`;
}

function ipKey(ip: string): string {
  return `ip:${ip}`;
}

function pruneExpired(now: number): void {
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) {
      buckets.delete(key);
    }
  }
}

function readBucket(key: string, now: number): Bucket {
  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= now) {
    const created = { count: 0, resetAt: now + LOGIN_RATE_LIMIT_WINDOW_MS };
    buckets.set(key, created);
    return created;
  }
  return existing;
}

export type LoginRateLimitResult =
  | { ok: true }
  | { ok: false; retryAfterSeconds: number };

export function checkLoginRateLimit(args: {
  ip: string;
  email: string;
  now?: number;
}): LoginRateLimitResult {
  const now = args.now ?? Date.now();
  pruneExpired(now);

  const pair = buckets.get(pairKey(args.ip, args.email));
  const ip = buckets.get(ipKey(args.ip));
  const pairBlocked =
    pair != null &&
    pair.resetAt > now &&
    pair.count >= LOGIN_RATE_LIMIT_MAX_FAILURES;
  const ipBlocked =
    ip != null &&
    ip.resetAt > now &&
    ip.count >= LOGIN_RATE_LIMIT_MAX_IP_FAILURES;

  if (!pairBlocked && !ipBlocked) {
    return { ok: true };
  }

  const resetAt = Math.max(
    pairBlocked && pair ? pair.resetAt : 0,
    ipBlocked && ip ? ip.resetAt : 0,
  );
  return {
    ok: false,
    retryAfterSeconds: Math.max(1, Math.ceil((resetAt - now) / 1000)),
  };
}

export function recordLoginFailure(args: {
  ip: string;
  email: string;
  now?: number;
}): void {
  const now = args.now ?? Date.now();
  pruneExpired(now);
  readBucket(pairKey(args.ip, args.email), now).count += 1;
  readBucket(ipKey(args.ip), now).count += 1;
}

export function clearLoginFailures(args: { ip: string; email: string }): void {
  buckets.delete(pairKey(args.ip, args.email));
}

/** Test helper. */
export function resetLoginRateLimitStore(): void {
  buckets.clear();
}
