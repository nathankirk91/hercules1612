import assert from "node:assert/strict";

const { canAssignPushEndpoint, PUSH_ENDPOINT_OWNED_BY_OTHER_USER } =
  await import("./push-endpoint-ownership.ts");

assert.equal(canAssignPushEndpoint(null, "user-a"), true);
assert.equal(canAssignPushEndpoint(undefined, "user-a"), true);
assert.equal(canAssignPushEndpoint("user-a", "user-a"), true);
assert.equal(canAssignPushEndpoint("user-b", "user-a"), false);
assert.match(PUSH_ENDPOINT_OWNED_BY_OTHER_USER, /another user/);

console.log("push-endpoint-ownership unit tests passed");
