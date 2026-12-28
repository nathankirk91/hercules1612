import assert from "node:assert/strict";

const {
  DEFAULT_TANKS,
  normalizeTankCode,
  isOverCapacity,
  overCapacityWarning,
  lowLimitWarning,
  highLimitWarning,
  bigJumpWarning,
  tankLevelWarnings,
  tankLevelDisplayWarnings,
  canLogTankLevelsToday,
  canEditTankLevelsForDay,
  canManageTanks,
  summarizeTankDay,
  previousYmd,
  parseYearMonth,
  daysInYearMonth,
  buildTankMonthCsv,
  operatorDisplayName,
} = await import("./tank-levels.ts");

assert.equal(DEFAULT_TANKS.length, 19);
assert.equal(
  DEFAULT_TANKS.some((tank) => tank.code.includes("*")),
  false,
);
assert.equal(
  DEFAULT_TANKS.every((tank) => tank.product.startsWith("DEMO ·")),
  true,
);
assert.deepEqual(
  DEFAULT_TANKS.find((tank) => tank.code === "T454"),
  {
    code: "T454",
    product: "DEMO · HXHCE",
    capacityKg: 55000,
    lowLimitKg: 5500,
    highLimitKg: 49500,
    sortOrder: 150,
  },
);
assert.equal(
  DEFAULT_TANKS.find((tank) => tank.code === "F501")?.capacityKg,
  6500,
);

assert.equal(normalizeTankCode("T454*"), "T454");
assert.equal(normalizeTankCode(" t455** "), "T455");
assert.equal(normalizeTankCode("f114"), "F114");

assert.equal(isOverCapacity(40000, 40000), false);
assert.equal(isOverCapacity(40001, 40000), true);
assert.equal(overCapacityWarning(100, 40000), null);
assert.match(overCapacityWarning(50000, 40000) ?? "", /Over capacity/);

assert.equal(lowLimitWarning(5000, 4000), null);
assert.match(lowLimitWarning(3000, 4000) ?? "", /Below low limit/);
assert.equal(highLimitWarning(36000, 36000), null);
assert.match(highLimitWarning(37000, 36000) ?? "", /Above high limit/);

assert.equal(bigJumpWarning(20000, null, 40000), null);
assert.equal(bigJumpWarning(21000, 20000, 40000), null);
assert.match(bigJumpWarning(30000, 20000, 40000) ?? "", /Big jump/);

const warns = tankLevelWarnings({
  levelKg: 50000,
  capacityKg: 40000,
  lowLimitKg: 4000,
  highLimitKg: 36000,
  yesterdayKg: 10000,
});
assert.ok(warns.some((w) => /Over capacity/.test(w)));
assert.ok(warns.some((w) => /Above high limit/.test(w)));
assert.ok(warns.some((w) => /Big jump/.test(w)));

{
  const limits = {
    capacityKg: 40000,
    lowLimitKg: 4000,
    highLimitKg: 36000,
    yesterdayKg: 10000,
  };
  const display = (extra) =>
    tankLevelDisplayWarnings({ savedKg: null, ...limits, ...extra });

  assert.deepEqual(display({}), []);
  assert.deepEqual(display({ savedKg: 50000 }), warns);
  assert.deepEqual(display({ actionWarnings: ["server"] }), ["server"]);
  // Entered values use the same rules as the server action.
  assert.deepEqual(display({ entered: "50000" }), warns);
  assert.deepEqual(
    display({ savedKg: 50000, actionWarnings: warns, entered: "10000" }),
    [],
  );
  assert.match(display({ entered: "1000" })[0] ?? "", /Below low limit/);
  assert.deepEqual(display({ entered: "" }), []);
  assert.deepEqual(display({ savedKg: 50000, entered: "" }), warns);
  for (const entered of ["-1", "50000.5", "invalid"]) {
    assert.deepEqual(display({ savedKg: 50000, entered }), []);
  }
}

assert.equal(canLogTankLevelsToday("STANDARD"), true);
assert.equal(canLogTankLevelsToday("APPROVER"), true);
assert.equal(canLogTankLevelsToday("ADMIN"), true);

assert.equal(
  canEditTankLevelsForDay("STANDARD", "2026-11-27", "2026-11-27"),
  true,
);
assert.equal(
  canEditTankLevelsForDay("STANDARD", "2026-11-26", "2026-11-27"),
  false,
);
assert.equal(
  canEditTankLevelsForDay("APPROVER", "2026-11-26", "2026-11-27"),
  false,
);
assert.equal(
  canEditTankLevelsForDay("ADMIN", "2026-11-26", "2026-11-27"),
  true,
);

assert.equal(canManageTanks("STANDARD"), false);
assert.equal(canManageTanks("APPROVER"), false);
assert.equal(canManageTanks("ADMIN"), true);

const summary = summarizeTankDay({
  totalActive: 19,
  loggedCount: 5,
  lastUpdatedAt: null,
});
assert.equal(summary.missingCount, 14);
assert.equal(summary.complete, false);

const complete = summarizeTankDay({
  totalActive: 2,
  loggedCount: 2,
  lastUpdatedAt: new Date(),
});
assert.equal(complete.complete, true);
assert.equal(complete.missingCount, 0);

assert.equal(previousYmd("2026-12-14"), "2026-12-13");
assert.equal(previousYmd("2026-03-01"), "2026-02-28");
assert.equal(previousYmd("bad"), null);

assert.deepEqual(parseYearMonth("2026-12"), { year: 2026, month: 12 });
assert.equal(parseYearMonth("2026-13"), null);
assert.equal(daysInYearMonth(2026, 2).length, 28);
assert.equal(daysInYearMonth(2024, 2).length, 29);

const csv = buildTankMonthCsv({
  days: ["2026-12-01", "2026-12-02"],
  tanks: [{ code: "F114" }, { code: "T454" }],
  levelByDayTank: new Map([
    ["2026-12-01|F114", 1000],
    ["2026-12-01|T454", null],
    ["2026-12-02|F114", 2000],
    ["2026-12-02|T454", 55000],
  ]),
});
assert.match(csv, /^﻿?Date,F114,T454/);
assert.match(csv, /2026-12-01,1000,/);
assert.match(csv, /2026-12-02,2000,55000/);

assert.equal(
  operatorDisplayName({ name: "Nathan", email: "n@example.com" }),
  "Nathan",
);
assert.equal(
  operatorDisplayName({ name: null, email: "op@example.com" }),
  "op@example.com",
);

console.log("tank-levels tests passed");
