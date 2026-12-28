import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");

describe("tank levels checklist day form", () => {
  it("uses checklist layout with progress, yesterday, and large kg inputs", () => {
    const form = readFileSync(
      join(root, "app/components/tank-levels-day-form.tsx"),
      "utf8",
    );

    assert.equal(/<table\b/.test(form), false, "day form must not use a table");
    assert.equal(
      /min-w-\[40rem\]/.test(form),
      false,
      "day form must not force a wide min-width",
    );
    assert.match(form, /Tank checklist/);
    assert.match(form, /Level \(kg\)/);
    assert.match(form, /Yesterday:/);
    assert.match(form, /h-14 w-full/);
    assert.match(form, /sticky bottom-0/);
    assert.match(form, /Save progress/);
    assert.match(form, /Confirm/);
    assert.match(form, /Note & photo/);
    assert.match(form, /role="progressbar"/);
    assert.match(form, /tankLevelFieldName/);
    assert.match(form, /shouldValidate:\s*"onBlur"/);
    assert.match(form, /shouldRevalidate:\s*"onBlur"/);
    assert.match(form, /multipart\/form-data/);
  });

  it("registers a PWA service worker with a fetch handler", () => {
    const sw = readFileSync(join(root, "public/sw.js"), "utf8");
    const entry = readFileSync(join(root, "app/entry.client.tsx"), "utf8");
    const manifest = readFileSync(
      join(root, "public/manifest.webmanifest"),
      "utf8",
    );

    assert.match(sw, /addEventListener\(\s*"fetch"/);
    assert.match(sw, /safeNotificationClickUrl/);
    assert.match(sw, /self\.location\.origin/);
    assert.match(entry, /serviceWorker\.register\(\s*"\/sw\.js"/);
    assert.match(manifest, /"display"\s*:\s*"standalone"/);
    assert.match(manifest, /"start_url"/);
  });
});
