import assert from "node:assert/strict";
import { test } from "node:test";

const {
  DEV_SESSION_SECRET,
  SESSION_SECRET_MIN_LENGTH,
  resolveSessionSecrets,
} = await import("./session-secret.server.ts");

test("production throws when SESSION_SECRET is missing", () => {
  assert.throws(
    () => resolveSessionSecrets({ NODE_ENV: "production" }),
    /SESSION_SECRET must be set/,
  );
});

test("production throws when SESSION_SECRET is shorter than 32 characters", () => {
  assert.throws(
    () =>
      resolveSessionSecrets({
        NODE_ENV: "production",
        SESSION_SECRET: "short-secret",
      }),
    /at least 32 characters/,
  );
});

test("production accepts a SESSION_SECRET of at least 32 characters", () => {
  const secret = "a".repeat(SESSION_SECRET_MIN_LENGTH);
  assert.deepEqual(
    resolveSessionSecrets({ NODE_ENV: "production", SESSION_SECRET: secret }),
    [secret],
  );
});

test("non-production falls back to the local-dev secret", () => {
  assert.deepEqual(resolveSessionSecrets({ NODE_ENV: "development" }), [
    DEV_SESSION_SECRET,
  ]);
  assert.deepEqual(resolveSessionSecrets({ NODE_ENV: "test" }), [
    DEV_SESSION_SECRET,
  ]);
});

test("non-production keeps an explicit SESSION_SECRET even if short", () => {
  assert.deepEqual(
    resolveSessionSecrets({
      NODE_ENV: "development",
      SESSION_SECRET: "local-dev",
    }),
    ["local-dev"],
  );
});
