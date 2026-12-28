export const PUSH_ENDPOINT_OWNED_BY_OTHER_USER =
  "This device is already registered to another user.";

/** True when the current user may create or refresh this push endpoint. */
export function canAssignPushEndpoint(
  existingUserId: string | null | undefined,
  currentUserId: string,
): boolean {
  return existingUserId == null || existingUserId === currentUserId;
}
