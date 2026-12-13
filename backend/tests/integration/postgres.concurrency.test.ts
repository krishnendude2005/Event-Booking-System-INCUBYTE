import { readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { getPool, closePool } from "../../src/db/pool";
import { PostgresBookingRepository } from "../../src/repositories/postgres/postgresBookingRepository";
import { PostgresEventRepository } from "../../src/repositories/postgres/postgresEventRepository";

/**
 * Real-database concurrency tests. These are skipped unless TEST_DATABASE_URL
 * points at a disposable PostgreSQL database (the schema is (re)created and
 * tables are truncated). They verify the transaction-level guarantees that the
 * in-memory repositories cannot exercise:
 *   - seat decrement + booking insert are atomic (no oversell),
 *   - concurrent cancels release seats exactly once.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

const DAY_MS = 24 * 60 * 60 * 1000;
const futureDate = () => new Date(Date.now() + 7 * DAY_MS);

async function createUser(): Promise<string> {
  const { rows } = await getPool().query<{ id: string }>(
    `INSERT INTO users (name, email, password_hash, role)
     VALUES ('Seat Holder', $1, 'x', 'user') RETURNING id`,
    [`user-${Math.random().toString(36).slice(2)}@example.com`],
  );
  return rows[0]!.id;
}

describe.skipIf(!TEST_DATABASE_URL)("Postgres concurrency invariants", () => {
  const events = new PostgresEventRepository();
  const bookings = new PostgresBookingRepository();

  beforeAll(async () => {
    process.env.DATABASE_URL = TEST_DATABASE_URL;
    const schema = readFileSync("db/schema.sql", "utf8");
    await getPool().query(schema);
  });

  afterAll(async () => {
    await closePool();
  });

  beforeEach(async () => {
    await getPool().query("TRUNCATE bookings, events, users RESTART IDENTITY CASCADE");
  });

  it("never oversells when two buyers race for the last seat", async () => {
    const event = await events.create({
      eventCode: `RACE-${Date.now()}`,
      name: "Last Seat",
      venue: "Arena",
      category: "concert",
      dateTime: futureDate(),
      ticketPrice: 10,
      seatsAvailable: 1,
    });
    const [userA, userB] = await Promise.all([createUser(), createUser()]);
    const now = new Date();

    const results = await Promise.all([
      bookings.createWithSeats({ userId: userA, eventId: event.id, tickets: 1, now }),
      bookings.createWithSeats({ userId: userB, eventId: event.id, tickets: 1, now }),
    ]);

    expect(results.filter((r) => r.ok)).toHaveLength(1);
    const reloaded = await events.findById(event.id);
    expect(reloaded?.seatsAvailable).toBe(0);
  });

  it("releases seats exactly once under concurrent cancellation", async () => {
    const event = await events.create({
      eventCode: `CANCEL-${Date.now()}`,
      name: "Cancel Race",
      venue: "Arena",
      category: "concert",
      dateTime: futureDate(),
      ticketPrice: 10,
      seatsAvailable: 10,
    });
    const userId = await createUser();

    const booked = await bookings.createWithSeats({
      userId,
      eventId: event.id,
      tickets: 2,
      now: new Date(),
    });
    expect(booked.ok).toBe(true);
    if (!booked.ok) return;

    const results = await Promise.all([
      bookings.cancelOwned(booked.booking.id, userId, new Date()),
      bookings.cancelOwned(booked.booking.id, userId, new Date()),
    ]);

    expect(results.filter((r) => r.ok)).toHaveLength(1);
    const reloaded = await events.findById(event.id);
    expect(reloaded?.seatsAvailable).toBe(10);
  });
});
