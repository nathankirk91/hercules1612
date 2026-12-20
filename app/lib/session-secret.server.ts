/** Minimum SESSION_SECRET length required in production. */
export const SESSION_SECRET_MIN_LENGTH = 32;

/** Local-dev fallback only. Never used when NODE_ENV is production. */
export const DEV_SESSION_SECRET = "dev-only-change-me";

/**
 * Resolve cookie-signing secrets. Production fails closed when SESSION_SECRET
 * is missing or shorter than 32 characters. Non-production may fall back to a
 * documented local-dev default.
 */
export function resolveSessionSecrets(
  env: NodeJS.ProcessEnv = process.env,
): string[] {
  const secret = env.SESSION_SECRET?.trim() ?? "";
  const isProduction = env.NODE_ENV === "production";

  if (isProduction) {
    if (secret.length < SESSION_SECRET_MIN_LENGTH) {
      throw new Error(
        `SESSION_SECRET must be set to at least ${SESSION_SECRET_MIN_LENGTH} characters in production.`,
      );
    }
    return [secret];
  }

  if (secret) {
    return [secret];
  }

  return [DEV_SESSION_SECRET];
}
