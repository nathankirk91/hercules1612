import assert from "node:assert/strict";

const { safeNotificationClickUrl } = await import("./notification-click-url.ts");

const origin = "https://hercules1612.com";

assert.equal(safeNotificationClickUrl("/approvals", origin), "/approvals");
assert.equal(
  safeNotificationClickUrl("https://hercules1612.com/tank-levels?date=2026-12-01", origin),
  "/tank-levels?date=2026-12-01",
);
assert.equal(
  safeNotificationClickUrl("https://evil.example/phish", origin),
  "/",
);
assert.equal(safeNotificationClickUrl("javascript:alert(1)", origin), "/");
assert.equal(safeNotificationClickUrl("//evil.example/x", origin), "/");
assert.equal(safeNotificationClickUrl("", origin), "/");
assert.equal(safeNotificationClickUrl(null, origin), "/");
assert.equal(
  safeNotificationClickUrl("/permits/runs/abc", origin, "/approvals"),
  "/permits/runs/abc",
);

console.log("notification-click-url unit tests passed");
