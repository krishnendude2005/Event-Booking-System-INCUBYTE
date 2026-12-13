import express, { type Express } from "express";
import cors from "cors";
import { env } from "./config/env";
import type { UserRepository } from "./repositories/userRepository";
import type { EventRepository } from "./repositories/eventRepository";
import type { BookingRepository } from "./repositories/bookingRepository";
import { AuthService } from "./services/authService";
import { EventService } from "./services/eventService";
import { BookingService } from "./services/bookingService";
import { createAuthRouter } from "./routes/authRoutes";
import { createEventRouter } from "./routes/eventRoutes";
import { createBookingRouter } from "./routes/bookingRoutes";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler";
import { createRateLimiter } from "./middleware/rateLimit";
import { getPool } from "./db/pool";

export interface AppDependencies {
  users: UserRepository;
  events: EventRepository;
  bookings: BookingRepository;
}

/**
 * Builds the Express application. Repositories are injected so that tests can
 * run against in-memory implementations while production wires PostgreSQL.
 */
export function createApp(deps: AppDependencies): Express {
  const app = express();

  app.use(
    cors({
      origin: env.clientOrigin === "*" ? true : env.clientOrigin.split(","),
    }),
  );
  app.use(express.json());

  const authService = new AuthService(deps.users, {
    jwtSecret: env.jwtSecret,
    jwtExpiresIn: env.jwtExpiresIn,
  });
  const eventService = new EventService(deps.events, deps.bookings);
  const bookingService = new BookingService(deps.bookings, deps.events);

  // Liveness: the process is up (does not touch the database).
  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok", uptime: process.uptime() });
  });

  // Readiness: the process can serve traffic (database reachable).
  app.get("/api/health/ready", async (_req, res) => {
    try {
      await getPool().query("SELECT 1");
      res.json({ status: "ready" });
    } catch {
      res.status(503).json({
        error: { message: "Database unavailable.", code: "not_ready" },
      });
    }
  });

  const authLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 50 });
  const bookingLimiter = createRateLimiter({ windowMs: 60 * 1000, max: 60 });

  app.use("/api/auth", authLimiter);
  app.use("/api/auth", createAuthRouter(authService));
  app.use("/api/events", createEventRouter(eventService, bookingService, bookingLimiter));
  app.use("/api/bookings", createBookingRouter(bookingService));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
