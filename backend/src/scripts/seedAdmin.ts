import { env } from "../config/env";
import { PostgresUserRepository } from "../repositories/postgres/postgresUserRepository";
import { hashPassword } from "../utils/password";

/**
 * Seeds (or promotes) an administrator account using the ADMIN_* env vars.
 * Run with: `npm run seed:admin`. Requires a reachable PostgreSQL database.
 *
 * NOTE: The default DB connection values in .env are DUMMY placeholders that
 * the project owner is expected to update manually before running this.
 */
async function main(): Promise<void> {
  const repo = new PostgresUserRepository();
  const email = env.admin.email.trim().toLowerCase();

  const existing = await repo.findByEmail(email);
  if (existing) {
    // eslint-disable-next-line no-console
    console.log(`Admin user already exists: ${email} (role=${existing.role})`);
    process.exit(0);
  }

  const passwordHash = await hashPassword(env.admin.password);
  const user = await repo.create({
    name: env.admin.name,
    email,
    passwordHash,
    role: "admin",
  });

  // eslint-disable-next-line no-console
  console.log(`Created admin user: ${user.email} (id=${user.id})`);
  process.exit(0);
}

main().catch((error) => {
  // eslint-disable-next-line no-console
  console.error("Failed to seed admin:", error);
  process.exit(1);
});
