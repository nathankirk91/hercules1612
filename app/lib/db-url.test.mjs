import assert from "node:assert/strict";
import { createHash } from "node:crypto";

const { normalizeDatabaseUrl, postgresSslConfig, postgresTlsCaBundle } =
  await import("./db-url.ts");
const { SUPABASE_PROD_CA_2021, SUPABASE_PROD_CA_2021_SHA256 } = await import(
  "./supabase-prod-ca.ts"
);

const previousNoVerify = process.env.DATABASE_SSL_NO_VERIFY;
delete process.env.DATABASE_SSL_NO_VERIFY;

{
  const der = Buffer.from(
    SUPABASE_PROD_CA_2021.replace(/-----BEGIN CERTIFICATE-----/, "")
      .replace(/-----END CERTIFICATE-----/, "")
      .replace(/\s+/g, ""),
    "base64",
  );
  assert.equal(
    createHash("sha256").update(der).digest("hex"),
    SUPABASE_PROD_CA_2021_SHA256,
  );
}

{
  const normalized = normalizeDatabaseUrl(
    "postgresql://postgres.abc:secret@aws-0-ap-southeast-2.pooler.supabase.com:6543/postgres",
  );
  const url = new URL(normalized);
  assert.equal(url.searchParams.has("sslmode"), false);
  assert.equal(url.searchParams.get("connect_timeout"), "15");
  assert.equal(url.searchParams.get("pgbouncer"), "true");
}

{
  const normalized = normalizeDatabaseUrl(
    "postgresql://user:pass@db.example.com:5432/postgres?sslmode=require&connect_timeout=5",
  );
  const url = new URL(normalized);
  assert.equal(url.searchParams.has("sslmode"), false);
  assert.equal(url.searchParams.get("connect_timeout"), "5");
}

{
  const normalized = normalizeDatabaseUrl(
    "postgresql://user:pass@aws-0-ap-southeast-2.pooler.supabase.com:6543/postgres?sslmode=no-verify&sslrootcert=/tmp/ca.crt",
  );
  const url = new URL(normalized);
  assert.equal(url.searchParams.has("sslmode"), false);
  assert.equal(url.searchParams.has("sslrootcert"), false);
}

{
  const normalized = normalizeDatabaseUrl(
    "postgresql://user:pass@localhost:5432/postgres",
  );
  const url = new URL(normalized);
  assert.equal(url.searchParams.has("sslmode"), false);
}

{
  const ssl = postgresSslConfig(
    "postgresql://postgres.abc:secret@aws-0-ap-southeast-2.pooler.supabase.com:6543/postgres",
  );
  assert.equal(ssl && ssl.rejectUnauthorized, true);
  assert.ok(ssl && "ca" in ssl && Array.isArray(ssl.ca));
  assert.ok(ssl.ca.includes(SUPABASE_PROD_CA_2021));
  assert.ok(ssl.ca.length > 1);
  assert.equal(postgresSslConfig("postgresql://u:p@localhost:5432/postgres"), false);
}

{
  const bundle = postgresTlsCaBundle();
  assert.ok(bundle.includes(SUPABASE_PROD_CA_2021));
}

{
  process.env.DATABASE_SSL_NO_VERIFY = "1";
  assert.deepEqual(
    postgresSslConfig(
      "postgresql://postgres.abc:secret@aws-0-ap-southeast-2.pooler.supabase.com:6543/postgres",
    ),
    { rejectUnauthorized: false },
  );
  delete process.env.DATABASE_SSL_NO_VERIFY;
}

{
  assert.equal(normalizeDatabaseUrl("not-a-url"), "not-a-url");
}

if (previousNoVerify === undefined) {
  delete process.env.DATABASE_SSL_NO_VERIFY;
} else {
  process.env.DATABASE_SSL_NO_VERIFY = previousNoVerify;
}

console.log("db-url unit tests passed");
