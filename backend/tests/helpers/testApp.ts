import type { Express } from "express";
import request from "supertest";
import { createApp } from "../../src/app";
import { InMemoryUserRepository } from "../../src/repositories/inMemory/inMemoryUserRepository";
import { InMemoryEventRepository } from "../../src/repositories/inMemory/inMemoryEventRepository";
import { InMemoryBookingRepository } from "../../src/repositories/inMemory/inMemoryBookingRepository";
import { hashPassword } from "../../src/utils/password";
import type { CreateEventInput, Role } from "../../src/domain/types";

export interface TestContext {
  app: Express;
  users: InMemoryUserRepository;
  events: InMemoryEventRepository;
  bookings: InMemoryBookingRepository;
}

/** Builds the full Express app wired to fast, isolated in-memory repositories. */
export function buildTestApp(): TestContext {
  const users = new InMemoryUserRepository();
  const events = new InMemoryEventRepository();
  const bookings = new InMemoryBookingRepository(events);
  const app = createApp({ users, events, bookings });
  return { app, users, events, bookings };
}

export async function seedUser(
  users: InMemoryUserRepository,
  options: {
    name?: string;
    email: string;
    password: string;
    role?: Role;
  },
) {
  return users.create({
    name: options.name ?? "Test User",
    email: options.email,
    passwordHash: await hashPassword(options.password),
    role: options.role ?? "user",
  });
}

export async function registerAndLogin(
  app: Express,
  email = "user@example.com",
  password = "secret123",
): Promise<string> {
  await request(app).post("/api/auth/register").send({
    name: "Test User",
    email,
    password,
  });
  const login = await request(app).post("/api/auth/login").send({ email, password });
  return login.body.token as string;
}

export async function adminToken(
  ctx: TestContext,
  email = "admin@example.com",
  password = "adminpass",
): Promise<string> {
  await seedUser(ctx.users, { email, password, role: "admin", name: "Admin" });
  const login = await request(ctx.app)
    .post("/api/auth/login")
    .send({ email, password });
  return login.body.token as string;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export function daysFromNow(days: number): Date {
  return new Date(Date.now() + days * DAY_MS);
}

let eventSequence = 0;

export function sampleEvent(
  overrides: Partial<CreateEventInput> = {},
): CreateEventInput {
  eventSequence += 1;
  return {
    eventCode: `EVT-${String(eventSequence).padStart(4, "0")}`,
    name: "Sample Concert",
    venue: "Grand Arena",
    category: "concert",
    dateTime: daysFromNow(7),
    ticketPrice: 50,
    seatsAvailable: 100,
    ...overrides,
  };
}
