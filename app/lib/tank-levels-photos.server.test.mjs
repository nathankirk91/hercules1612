import assert from "node:assert/strict";
import { test } from "node:test";

const { hydrateTankPhotoFields } = await import(
  "./tank-levels-photos.server.ts"
);

const PNG_BYTES = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

test("hydrateTankPhotoFields stores a PNG upload as a data URL", async () => {
  const formData = new FormData();
  formData.set(
    "photoFile.tank-a",
    new File([PNG_BYTES], "tank.png", { type: "image/png" }),
  );
  const result = await hydrateTankPhotoFields(formData);
  assert.equal(result.error, null);
  const stored = String(formData.get("photoDataUrl.tank-a") ?? "");
  assert.match(stored, /^data:image\/png;base64,/);
});

test("hydrateTankPhotoFields rejects SVG uploads", async () => {
  const formData = new FormData();
  formData.set(
    "photoFile.tank-a",
    new File(["<svg xmlns='http://www.w3.org/2000/svg'></svg>"], "tank.svg", {
      type: "image/svg+xml",
    }),
  );
  const result = await hydrateTankPhotoFields(formData);
  assert.match(result.error ?? "", /PNG, JPEG, or WebP/);
});

test("hydrateTankPhotoFields rejects files whose magic bytes are not an image", async () => {
  const formData = new FormData();
  formData.set(
    "photoFile.tank-a",
    new File(["not-an-image"], "tank.jpg", { type: "image/jpeg" }),
  );
  const result = await hydrateTankPhotoFields(formData);
  assert.match(result.error ?? "", /PNG, JPEG, or WebP/);
});
