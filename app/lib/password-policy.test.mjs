import assert from "node:assert/strict";

const { MIN_NEW_PASSWORD_LENGTH, newPasswordError } = await import(
  "./password-policy.ts"
);

assert.equal(MIN_NEW_PASSWORD_LENGTH, 12);
assert.equal(newPasswordError("short"), "Password must be at least 12 characters.");
assert.equal(newPasswordError("12345678901"), "Password must be at least 12 characters.");
assert.equal(newPasswordError("123456789012"), null);
assert.equal(newPasswordError(""), "Password must be at least 12 characters.");

console.log("password-policy unit tests passed");
