import assert from "node:assert/strict";

const { resolveSeedPassword } = await import("./seed-credentials.ts");

assert.equal(
  resolveSeedPassword({
    envPassword: undefined,
    nodeEnv: "development",
    envName: "SEED_ADMIN_PASSWORD",
  }),
  "changeme",
);

assert.equal(
  resolveSeedPassword({
    envPassword: "local-dev-password",
    nodeEnv: undefined,
    envName: "SEED_ADMIN_PASSWORD",
  }),
  "local-dev-password",
);

assert.throws(
  () =>
    resolveSeedPassword({
      envPassword: undefined,
      nodeEnv: "production",
      envName: "SEED_ADMIN_PASSWORD",
    }),
  /SEED_ADMIN_PASSWORD must be set/,
);

assert.throws(
  () =>
    resolveSeedPassword({
      envPassword: "changeme",
      nodeEnv: "production",
      envName: "SEED_OPERATOR_PASSWORD",
    }),
  /must not use the default seed password/,
);

assert.throws(
  () =>
    resolveSeedPassword({
      envPassword: "short-pass",
      nodeEnv: "production",
      envName: "SEED_OPERATOR_PASSWORD",
    }),
  /at least 12 characters/,
);

assert.equal(
  resolveSeedPassword({
    envPassword: "production-ok-password",
    nodeEnv: "production",
    envName: "SEED_ADMIN_PASSWORD",
  }),
  "production-ok-password",
);

console.log("seed-credentials unit tests passed");
