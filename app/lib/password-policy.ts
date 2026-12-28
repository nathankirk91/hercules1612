/** Minimum length for newly created or updated passwords. Sign-in stays unchanged. */
export const MIN_NEW_PASSWORD_LENGTH = 12;

export function newPasswordError(password: string): string | null {
  if (!password || password.length < MIN_NEW_PASSWORD_LENGTH) {
    return `Password must be at least ${MIN_NEW_PASSWORD_LENGTH} characters.`;
  }
  return null;
}
