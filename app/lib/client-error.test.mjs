import assert from "node:assert/strict";

const { clientSafeErrorMessage } = await import("./client-error.ts");

assert.equal(
  clientSafeErrorMessage(new Error("relation users does not exist"), "Could not save."),
  "Could not save.",
);
assert.equal(
  clientSafeErrorMessage(
    new Error("Photo must be a PNG, JPEG, or WebP image."),
    "Could not save levels.",
    ["Photo must be a PNG, JPEG, or WebP image."],
  ),
  "Photo must be a PNG, JPEG, or WebP image.",
);
assert.equal(clientSafeErrorMessage("nope", "Could not save."), "Could not save.");

console.log("client-error unit tests passed");
