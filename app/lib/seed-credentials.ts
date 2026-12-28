import { MIN_NEW_PASSWORD_LENGTH } from "./password-policy.ts";

const FALLBACK_SEED_PASSWORD = "changeme";

/**
 * Resolve a seed password. Production refuses the public "changeme" fallback
 * and requires an explicit SEED_*_PASSWORD of at least the new-password floor.
 */
export function resolveSeedPassword(args: {
  envPassword: string | undefined;
  nodeEnv: string | undefined;
  envName: string;
}): string {
  const explicit = args.envPassword?.trim() ?? "";
  const isProduction = args.nodeEnv === "production";

  if (!explicit) {
    if (isProduction) {
      throw new Error(
        `${args.envName} must be set when NODE_ENV is production.`,
      );
    }
    return FALLBACK_SEED_PASSWORD;
  }

  if (isProduction && explicit === FALLBACK_SEED_PASSWORD) {
    throw new Error(
      `${args.envName} must not use the default seed password in production.`,
    );
  }

  if (isProduction && explicit.length < MIN_NEW_PASSWORD_LENGTH) {
    throw new Error(
      `${args.envName} must be at least ${MIN_NEW_PASSWORD_LENGTH} characters in production.`,
    );
  }

  return explicit;
}
