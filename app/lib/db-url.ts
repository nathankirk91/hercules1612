import { rootCertificates } from "node:tls";

import { SUPABASE_PROD_CA_2021 } from "./supabase-prod-ca.ts";

export type PostgresSslConfig =
  | false
  | { rejectUnauthorized: false }
  | { rejectUnauthorized: true; ca: string[] };

function isLocalHostname(hostname: string): boolean {
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1";
}

function sslNoVerifyEnabled(): boolean {
  const value = process.env.DATABASE_SSL_NO_VERIFY?.trim().toLowerCase();
  return value === "1" || value === "true" || value === "yes";
}

/**
 * Combined trust store: Node public CAs plus the official Supabase Root 2021 CA.
 * Passing `ca` to Node TLS replaces the default store, so public roots must be
 * included for non-Supabase hosts and for direct `*.supabase.co` certificates
 * that already chain to a public CA.
 */
export function postgresTlsCaBundle(): string[] {
  return [...rootCertificates, SUPABASE_PROD_CA_2021];
}

/**
 * Ensure serverless-friendly query params on DATABASE_URL.
 * - Strip sslmode/sslrootcert so node-pg honours Pool `ssl` (URL sslmode
 *   overrides the `ssl` object and previously forced no-verify).
 * - connect_timeout for slow cold connects / paused projects
 * - pgbouncer=true on transaction pooler hosts (disables prepared statements)
 */
export function normalizeDatabaseUrl(connectionString: string): string {
  let url: URL;
  try {
    url = new URL(connectionString);
  } catch {
    return connectionString;
  }

  if (!isLocalHostname(url.hostname)) {
    // Keep TLS policy in postgresSslConfig(); URL ssl* params replace Pool ssl.
    url.searchParams.delete("sslmode");
    url.searchParams.delete("sslrootcert");
    url.searchParams.delete("sslcert");
    url.searchParams.delete("sslkey");
  }

  if (!url.searchParams.has("connect_timeout")) {
    // libpq seconds — give cold starts / waking projects more headroom
    url.searchParams.set("connect_timeout", "15");
  }

  const usesPooler =
    url.port === "6543" ||
    url.hostname.includes("pooler") ||
    url.searchParams.get("pgbouncer") === "true";
  if (usesPooler && !url.searchParams.has("pgbouncer")) {
    url.searchParams.set("pgbouncer", "true");
  }

  return url.toString();
}

/**
 * SSL options for node-pg against hosted Postgres.
 * Default is certificate + hostname verification. Set DATABASE_SSL_NO_VERIFY=1
 * only as an emergency rollback if Supabase rotates the pooler CA.
 */
export function postgresSslConfig(connectionString: string): PostgresSslConfig {
  try {
    const url = new URL(connectionString);
    if (isLocalHostname(url.hostname)) {
      return false;
    }
  } catch {
    // Fall through — assume remote.
  }

  if (sslNoVerifyEnabled()) {
    return { rejectUnauthorized: false };
  }

  return {
    rejectUnauthorized: true,
    ca: postgresTlsCaBundle(),
  };
}
