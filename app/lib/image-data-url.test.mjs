import assert from "node:assert/strict";
import { test } from "node:test";

const {
  MAX_SIGNATURE_DATA_URL_CHARS,
  detectImageKindFromBytes,
  historicalInitialsText,
  isAllowedImageDataUrl,
  safeImageSrc,
} = await import("./image-data-url.ts");

const PNG =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

test("accepts png data URLs with matching magic bytes", () => {
  assert.equal(isAllowedImageDataUrl(PNG, MAX_SIGNATURE_DATA_URL_CHARS), true);
  assert.equal(safeImageSrc(PNG, MAX_SIGNATURE_DATA_URL_CHARS), PNG);
});

test("rejects SVG, arbitrary strings, and mismatched magic bytes", () => {
  assert.equal(
    isAllowedImageDataUrl(
      "data:image/svg+xml;base64,PHN2Zy8+",
      MAX_SIGNATURE_DATA_URL_CHARS,
    ),
    false,
  );
  assert.equal(isAllowedImageDataUrl("JD", MAX_SIGNATURE_DATA_URL_CHARS), false);
  assert.equal(
    isAllowedImageDataUrl(
      "data:image/png;base64,AAAA",
      MAX_SIGNATURE_DATA_URL_CHARS,
    ),
    false,
  );
  assert.equal(safeImageSrc("javascript:alert(1)", 250_000), null);
});

test("rejects oversized data URLs", () => {
  const huge = `data:image/png;base64,${"A".repeat(250_001)}`;
  assert.equal(isAllowedImageDataUrl(huge, MAX_SIGNATURE_DATA_URL_CHARS), false);
});

test("detects png and jpeg magic bytes", () => {
  assert.equal(
    detectImageKindFromBytes(
      Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    ),
    "png",
  );
  assert.equal(
    detectImageKindFromBytes(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0])),
    "jpeg",
  );
  assert.equal(
    detectImageKindFromBytes(Uint8Array.from([0x3c, 0x73, 0x76, 0x67])),
    null,
  );
});

test("historical initials stay available as text, not img src", () => {
  assert.equal(historicalInitialsText("JD"), "JD");
  assert.equal(historicalInitialsText(PNG), null);
  assert.equal(safeImageSrc("JD", MAX_SIGNATURE_DATA_URL_CHARS), null);
});