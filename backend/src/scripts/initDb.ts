import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import "dotenv/config";
import { closePool, getPool, withTransaction } from "../db/pool";

/**
 * Applies the idempotent PostgreSQL DDL in db/schema.sql.
 * Run with: `npm run db:init`. Safe to run repeatedly; it never drops data.
 */
async function main(): Promise<void> {
  const schemaPath = resolve(__dirname, "../../db/schema.sql");
  const schema = readFileSync(schemaPath, "utf8");

  await withTransaction(async (client) => {
    await client.query(schema);
  });

  const { rows } = await getPool().query<{ table_name: string }>(
    "SELECT table_name FROM information_schema.tables " +
      "WHERE table_schema = 'public' ORDER BY table_name",
  );
  const tables = rows.map((row) => row.table_name).join(", ");

  // eslint-disable-next-line no-console
  console.log(`Database schema is ready. Tables: ${tables}`);
}

main()
  .catch((error: { code?: string; message?: string }) => {
    // eslint-disable-next-line no-console
    console.error(
      `Failed to initialize the database schema${
        error.code ? ` (${error.code})` : ""
      }: ${error.message ?? "unknown error"}`,
    );
    process.exitCode = 1;
  })
  .finally(async () => {
    await closePool();
  });
