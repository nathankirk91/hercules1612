import assert from "node:assert/strict";
import { test } from "node:test";

const { expectedRequestOrigin, isSameOriginMutation } = await import(
  "./same-origin.server.ts"
);

test("GET requests skip the same-origin mutation check", () => {
  const request = new Request("https://hercules1612.com/logout", {
    method: "GET",
  });
  assert.equal(isSameOriginMutation(request), true);
});

test("POST with matching Origin is allowed", () => {
  const request = new Request("https://hercules1612.com/logout", {
    method: "POST",
    headers: {
      host: "hercules1612.com",
      origin: "https://hercules1612.com",
    },
  });
  assert.equal(isSameOriginMutation(request), true);
});

test("POST with mismatched Origin is rejected", () => {
  const request = new Request("https://hercules1612.com/logout", {
    method: "POST",
    headers: {
      host: "hercules1612.com",
      origin: "https://evil.example",
    },
  });
  assert.equal(isSameOriginMutation(request), false);
});

test("POST falls back to Referer when Origin is absent", () => {
  const request = new Request("https://hercules1612.com/tank-levels", {
    method: "POST",
    headers: {
      host: "hercules1612.com",
      referer: "https://hercules1612.com/tank-levels",
    },
  });
  assert.equal(isSameOriginMutation(request), true);
});

test("POST without Origin or Referer is rejected", () => {
  const request = new Request("https://hercules1612.com/login", {
    method: "POST",
    headers: { host: "hercules1612.com" },
  });
  assert.equal(isSameOriginMutation(request), false);
});

test("Vercel forwarded host and proto define the expected origin", () => {
  const request = new Request("http://internal/login", {
    method: "POST",
    headers: {
      host: "internal",
      "x-forwarded-host": "hercules1612-git-preview.vercel.app",
      "x-forwarded-proto": "https",
      origin: "https://hercules1612-git-preview.vercel.app",
    },
  });
  assert.equal(
    expectedRequestOrigin(request),
    "https://hercules1612-git-preview.vercel.app",
  );
  assert.equal(isSameOriginMutation(request), true);
});
