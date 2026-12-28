/** Return a known-safe message, otherwise a generic fallback. */
export function clientSafeErrorMessage(
  error: unknown,
  fallback: string,
  allowedMessages: readonly string[] = [],
): string {
  if (error instanceof Error && allowedMessages.includes(error.message)) {
    return error.message;
  }
  return fallback;
}
