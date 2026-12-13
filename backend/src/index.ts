import { createApp } from "./app";
import { env } from "./config/env";
import { closePool } from "./db/pool";
import { PostgresUserRepository } from "./repositories/postgres/postgresUserRepository";
import { PostgresEventRepository } from "./repositories/postgres/postgresEventRepository";
import { PostgresBookingRepository } from "./repositories/postgres/postgresBookingRepository";

const app = createApp({
  users: new PostgresUserRepository(),
  events: new PostgresEventRepository(),
  bookings: new PostgresBookingRepository(),
});

const server = app.listen(env.port, () => {
  // eslint-disable-next-line no-console
  console.log(`Event Ticket Booking API listening on http://localhost:${env.port}`);
});

function shutdown(signal: string): void {
  // eslint-disable-next-line no-console
  console.log(`Received ${signal}, shutting down gracefully...`);
  server.close(() => {
    void closePool().finally(() => process.exit(0));
  });
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
