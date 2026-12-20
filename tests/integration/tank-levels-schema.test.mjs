import assert from "node:assert/strict";
import { parseWithZod } from "@conform-to/zod/v4";

const {
  tankDaySaveSchema,
  tankUpsertSchema,
  tankLevelFieldName,
  tankNoteFieldName,
  tankPhotoFieldName,
} = await import("../../app/lib/tank-levels.schema.ts");

const dayOk = tankDaySaveSchema.safeParse({
  day: "2026-11-27",
  intent: "save",
  levelKg: {
    tankA: "",
    tankB: "1200",
    tankC: "0",
  },
  note: {
    tankB: "sight glass cloudy",
  },
});
assert.equal(dayOk.success, true);
if (dayOk.success) {
  assert.equal(dayOk.data.day, "2026-11-27");
  assert.equal(dayOk.data.intent, "save");
  assert.deepEqual(dayOk.data.entries, [
    {
      tankId: "tankB",
      levelKg: 1200,
      note: "sight glass cloudy",
      photoDataUrl: undefined,
    },
    {
      tankId: "tankC",
      levelKg: 0,
      note: undefined,
      photoDataUrl: undefined,
    },
  ]);
}

const dayBad = tankDaySaveSchema.safeParse({
  day: "2026-11-27",
  levelKg: { tankA: "-1" },
});
assert.equal(dayBad.success, false);

const dayOverCapacityStillOk = tankDaySaveSchema.safeParse({
  day: "2026-11-27",
  levelKg: { tankA: "999999" },
});
assert.equal(dayOverCapacityStillOk.success, true);

const createOk = tankUpsertSchema.safeParse({
  intent: "create",
  code: "T454*",
  product: "HXHCE",
  capacityKg: "55000",
  lowLimitKg: "5500",
  highLimitKg: "49500",
  sortOrder: "10",
  isActive: "on",
});
assert.equal(createOk.success, true);
if (createOk.success) {
  assert.equal(createOk.data.code, "T454");
  assert.equal(createOk.data.capacityKg, 55000);
  assert.equal(createOk.data.lowLimitKg, 5500);
  assert.equal(createOk.data.highLimitKg, 49500);
  assert.equal(createOk.data.isActive, true);
}

const createMissingProduct = tankUpsertSchema.safeParse({
  intent: "create",
  code: "X1",
  product: "",
  capacityKg: "100",
});
assert.equal(createMissingProduct.success, false);

const cuid = "cmwy45buj000008jym8i85ewk";
assert.equal(tankLevelFieldName(cuid), `levelKg.${cuid}`);
assert.equal(tankNoteFieldName(cuid), `note.${cuid}`);
assert.equal(tankPhotoFieldName(cuid), `photoDataUrl.${cuid}`);

// Conform drops bracket keys with non-numeric segments (cuids). Dot notation
// is required for levelKg.<tankId> to appear in the parsed payload.
{
  const broken = new FormData();
  broken.set("day", "2026-11-27");
  broken.set(`levelKg[${cuid}]`, "12345");
  const brokenSubmission = parseWithZod(broken, { schema: tankDaySaveSchema });
  assert.equal(brokenSubmission.status, "success");
  if (brokenSubmission.status === "success") {
    assert.deepEqual(
      brokenSubmission.value.entries,
      [],
      "bracket cuid keys must not silently parse as entries",
    );
  }
}

{
  const ok = new FormData();
  ok.set("day", "2026-11-27");
  ok.set("intent", "confirm");
  ok.set(tankLevelFieldName(cuid), "12345");
  ok.set(tankLevelFieldName("other"), "");
  ok.set(tankNoteFieldName(cuid), "ok");
  const okSubmission = parseWithZod(ok, { schema: tankDaySaveSchema });
  assert.equal(okSubmission.status, "success");
  if (okSubmission.status === "success") {
    assert.equal(okSubmission.value.intent, "confirm");
    assert.deepEqual(okSubmission.value.entries, [
      {
        tankId: cuid,
        levelKg: 12345,
        note: "ok",
        photoDataUrl: undefined,
      },
    ]);
  }
}

{
  const png =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
  const ok = tankDaySaveSchema.safeParse({
    day: "2026-11-27",
    levelKg: { tankA: "10" },
    photoDataUrl: { tankA: png },
  });
  assert.equal(ok.success, true);

  const svg = tankDaySaveSchema.safeParse({
    day: "2026-11-27",
    levelKg: { tankA: "10" },
    photoDataUrl: { tankA: "data:image/svg+xml;base64,PHN2Zy8+" },
  });
  assert.equal(svg.success, false);

  const arbitrary = tankDaySaveSchema.safeParse({
    day: "2026-11-27",
    levelKg: { tankA: "10" },
    photoDataUrl: { tankA: "https://evil.example/x.png" },
  });
  assert.equal(arbitrary.success, false);
}

console.log("tank-levels schema integration tests passed");
