import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const schema = readFileSync(path.join(root, "prisma/schema.prisma"), "utf8");
const migration = readFileSync(
  path.join(
    root,
    "prisma/migrations/20261228010000_enable_public_rls/migration.sql",
  ),
  "utf8",
);

const mappedTables = [
  ...schema.matchAll(/model \w+ \{[\s\S]*?@@map\("([^"]+)"\)/g),
].map((match) => match[1]);
assert.ok(mappedTables.length >= 20, "expected mapped application tables");

for (const table of mappedTables) {
  const pattern = new RegExp(
    `ALTER TABLE "public"\\."${table}" ENABLE ROW LEVEL SECURITY;`,
  );
  assert.match(
    migration,
    pattern,
    `RLS migration must enable RLS on ${table}`,
  );
}

assert.match(
  migration,
  /ALTER TABLE "public"\."_prisma_migrations" ENABLE ROW LEVEL SECURITY;/,
);
assert.equal(/CREATE POLICY/i.test(migration), false);
assert.equal(/\bTO\s+(anon|authenticated)\b/i.test(migration), false);
assert.equal(/\bGRANT\b/i.test(migration), false);

console.log("rls-migration integration tests passed");
