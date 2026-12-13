import { readFileSync } from "node:fs";
import { isAbsolute, resolve } from "node:path";
import { Pool, type PoolClient, type PoolConfig } from "pg";

const AIVEN_HOST_SUFFIX = ".aivencloud.com";
const DEFAULT_AIVEN_CA_PATH = resolve(__dirname, "../../certs/aiven-ca.pem");
const SSL_QUERY_PARAMS = [
  "ssl",
  "sslmode",
  "sslcert",
  "sslkey",
  "sslrootcert",
] as const;

/**
 * Shared PostgreSQL connection pool.
 *
 * The connection values are intentionally DUMMY by default (see .env.example)
 * and are expected to be replaced manually by the project owner. The pool is
 * created lazily by the driver: no connection is opened until the first query,
 * so importing this module (e.g. for tests against in-memory repositories)
 * never requires a reachable database.
 */
let pool: Pool | null = null;

/**
 * `pg-connection-string` replaces the explicit `ssl` object when the URL
 * contains SSL parameters. Remove them so this module stays the single source
 * of truth for TLS configuration.
 */
function withoutSslQueryParams(connectionString: string): string {
  if (
    !/[?&](?:ssl|sslmode|sslcert|sslkey|sslrootcert)=/i.test(connectionString)
  ) {
    return connectionString;
  }
  const url = new URL(connectionString);
  for (const key of SSL_QUERY_PARAMS) {
    url.searchParams.delete(key);
  }
  return url.toString();
}

function hostFromConnectionString(connectionString: string): string {
  try {
    return new URL(connectionString).hostname;
  } catch {
    // Do not include the URL in the error: it contains credentials.
    throw new Error("DATABASE_URL is not a valid PostgreSQL connection URL.");
  }
}

function readCaCertificate(configuredPath: string): string {
  const path = isAbsolute(configuredPath)
    ? configuredPath
    : resolve(process.cwd(), configuredPath);

  try {
    const certificate = readFileSync(path, "utf8").trim();
    if (!certificate.includes("BEGIN CERTIFICATE")) {
      throw new Error("the file does not contain a PEM certificate");
    }
    return certificate;
  } catch (error) {
    const reason = error instanceof Error ? error.message : "unknown error";
    // Never include certificate contents or credentials in the message.
    throw new Error(
      `Unable to load the PostgreSQL CA certificate from "${path}": ${reason}. ` +
        "Set DATABASE_SSL_CA or PGSSLROOTCERT to a valid PEM file.",
    );
  }
}

function sslForHost(host: string | undefined): PoolConfig["ssl"] {
  const configuredCa = process.env.DATABASE_SSL_CA ?? process.env.PGSSLROOTCERT;
  const mode = (
    process.env.DATABASE_SSL_MODE ??
    process.env.PGSSLMODE ??
    ""
  ).toLowerCase();
  const isAiven = host?.toLowerCase().endsWith(AIVEN_HOST_SUFFIX) ?? false;

  // Aiven requires TLS; never let a local "disable" setting apply to it.
  if (mode === "disable" && !isAiven) {
    return false;
  }
  if (configuredCa) {
    return { ca: readCaCertificate(configuredCa), rejectUnauthorized: true };
  }
  if (isAiven) {
    return {
      ca: readCaCertificate(DEFAULT_AIVEN_CA_PATH),
      rejectUnauthorized: true,
    };
  }
  if (["prefer", "require", "verify-ca", "verify-full"].includes(mode)) {
    return { rejectUnauthorized: true };
  }
  return false;
}

function poolConfig(): PoolConfig {
  if (process.env.DATABASE_URL) {
    const connectionString = withoutSslQueryParams(process.env.DATABASE_URL);
    return {
      connectionString,
      ssl: sslForHost(hostFromConnectionString(connectionString)),
    };
  }

  const host = process.env.PGHOST;
  return {
    host,
    port: process.env.PGPORT ? Number(process.env.PGPORT) : undefined,
    user: process.env.PGUSER,
    password: process.env.PGPASSWORD,
    database: process.env.PGDATABASE,
    ssl: sslForHost(host),
  };
}

export function getPool(): Pool {
  if (!pool) {
    pool = new Pool(poolConfig());
  }
  return pool;
}

export async function closePool(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = null;
  }
}

/**
 * Runs `fn` inside a single database transaction on a dedicated pooled client.
 * Commits on success, rolls back on any thrown error, and always releases the
 * client back to the pool. Use this for multi-statement operations that must be
 * atomic (e.g. decrementing seats and inserting a booking).
 */
export async function withTransaction<T>(
  fn: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch {
      // Ignore rollback failures; surface the original error.
    }
    throw error;
  } finally {
    client.release();
  }
}
