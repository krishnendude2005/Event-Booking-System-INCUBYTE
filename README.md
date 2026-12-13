# Eventide - Event Ticket Booking System

A full-stack **Event Ticket Booking System** built for the TDD Kata. It lets
users browse upcoming events, book tickets, and manage (cancel) their bookings,
while administrators create and maintain events and top up seat inventory.

The project is a monorepo with a **Node.js + Express + PostgreSQL** REST API and
a **React + Vite + Tailwind CSS** single-page application. Business logic is
developed with **Test-Driven Development (TDD)** and verified by an automated
**Vitest + Supertest** suite.

> **Database credentials are intentionally dummy placeholders.** The owner is
> expected to update `backend/.env` manually (see
> [Environment variables](#environment-variables)). The test suite does **not**
> need a database - it runs against in-memory repositories.

---

## Table of contents

- [Overview](#overview)
- [Tech stack](#tech-stack)
- [Architecture](#architecture)
- [Features](#features)
- [Business rules](#business-rules)
- [Project structure](#project-structure)
- [Getting started](#getting-started)
- [Environment variables](#environment-variables)
- [API reference](#api-reference)
- [Testing](#testing)
- [Screenshots](#screenshots)
- [My AI Usage](#my-ai-usage)
- [Design decisions](#design-decisions)

---

## Overview

Eventide has two audiences:

- **Customers** register/log in, browse and filter upcoming events, book a chosen
  number of tickets, review their bookings, and cancel bookings that are still
  cancellable.
- **Administrators** additionally create, update and delete events, and add seats
  to existing events.

Authentication is token-based (JWT). Passwords are stored only as bcrypt hashes.

---

## Tech stack

| Layer          | Technology                                             |
| -------------- | ------------------------------------------------------ |
| Backend        | Node.js, TypeScript, Express                          |
| Database       | PostgreSQL (via `pg` driver)                          |
| Auth           | JSON Web Tokens (`jsonwebtoken`) + `bcryptjs`         |
| Validation     | `zod`                                                  |
| Backend tests  | Vitest + Supertest                                    |
| Frontend       | React 18, Vite, TypeScript                            |
| Styling        | Tailwind CSS (HTML5/CSS3)                              |
| Routing        | React Router                                           |

---

## Architecture

The backend follows a layered, dependency-inverted design:

```
HTTP request
   │
   ▼
routes/  ── express routers + zod validation
   │
   ▼
services/  ── business rules (framework-agnostic, no DB imports)
   │            depends only on repository INTERFACES
   ▼
repositories/
   ├── inMemory/   ── fast test doubles (no database needed)
   └── postgres/   ── thin adapters around the `pg` Pool (runtime)
```

Because services depend on interfaces rather than PostgreSQL, the complete
business rule set is unit-tested hermetically, and the Postgres adapters are
swappable. `createApp(deps)` accepts injected repositories, so integration
tests wire the in-memory implementations while production wires PostgreSQL.

---

## Features

### Customer
- Register and log in (JWT returned, stored on the client).
- Dashboard of all upcoming events.
- Search / filter by **name**, **venue**, **category**, **date range** and
  **price range**.
- Book tickets with a quantity chooser; the total price is shown before
  confirming. The **Book** button is disabled when the event is **sold out** or
  **already started**.
- "My Bookings" page listing all bookings with status, with a **Cancel** action
  for still-cancellable bookings.

### Administrator
- Add, update and delete events.
- Add seats to an event.
- All admin endpoints are guarded (JWT + `admin` role).

### Cross-cutting
- Consistent JSON error envelope and clear, user-facing messages.
- Responsive, dark, modern UI with loading/empty/success/error states.
- Seats are decremented atomically; invalid bookings never change seats.

---

## Business rules

Each rule is covered by tests (unit and/or integration):

1. **Unique event code** - creating/updating with a duplicate code is rejected
   with `409` and a clear message (case-insensitive). Keeping an event's own
   code on update is allowed.
2. **Ticket count** - must be a whole number `>= 1` and `<=` seats available;
   invalid requests return `400` and **seats remain unchanged**.
3. **No past bookings** - events whose date/time has passed cannot be booked.
4. **Booking record** - stores user, event, tickets, a **total price snapshot**
   (`ticket price at booking * tickets`), booking time, and status
   (`confirmed`/`cancelled`).
5. **Add seats** - admin only, integer `>= 1`, increments availability.
6. **Cancellation** - only the owner, only before the event starts, and not
   twice; cancelling marks the booking `cancelled` and returns its seats.
7. **Authorization** - admin-only endpoints reject non-admins (`403`) and
   anonymous requests (`401`).
8. **Password safety** - passwords are never returned and stored only as hashes.

---

## Project structure

```
.
├── context.txt                 # Original task brief
├── plan.txt                    # Implementation plan
├── README.md
├── package.json                # Root convenience scripts
├── prompts/                    # AI session history (see folder)
├── backend/
│   ├── db/schema.sql           # PostgreSQL DDL
│   ├── src/
│   │   ├── app.ts              # createApp(repos) factory
│   │   ├── index.ts            # Wires Postgres repos + HTTP server
│   │   ├── config/env.ts
│   │   ├── domain/             # types + ApiError
│   │   ├── middleware/         # auth, validation, error handler
│   │   ├── repositories/       # interfaces + inMemory/ + postgres/
│   │   ├── routes/             # auth, events, bookings
│   │   ├── services/           # auth, event, booking business logic
│   │   ├── scripts/seedAdmin.ts
│   │   └── utils/              # jwt, password, ids, asyncHandler
│   └── tests/                  # unit + integration suites
└── frontend/
    ├── src/
    │   ├── api/client.ts       # typed fetch client
    │   ├── context/            # AuthContext
    │   ├── components/         # Navbar, EventCard, modals, forms...
    │   ├── pages/              # Login, Register, Events, Bookings, Admin
    │   └── utils/format.ts
    └── index.html
```

---

## Getting started

### Prerequisites

- Node.js 18+ (tested with Node 22/26)
- A PostgreSQL instance (only needed to run the app; **not** for tests)
- npm

### 1. Install dependencies

From the repository root:

```bash
npm run install:all
```

or manually:

```bash
cd backend  && npm install
cd ../frontend && npm install
```

### 2. Backend

```bash
cd backend
cp .env.example .env        # then edit values (DB credentials are dummy!)
```

Create the schema in your PostgreSQL database:

```bash
npm run db:init
```

This is idempotent and safe to rerun; it never drops existing data. It is
equivalent to `psql "$DATABASE_URL" -f db/schema.sql` when `psql` is available.

Start the API (http://localhost:4000):

```bash
npm run dev
```

Optional: create an administrator account using the `ADMIN_*` values in `.env`.

```bash
npm run seed:admin
```

### 3. Frontend

```bash
cd frontend
cp .env.example .env        # sets VITE_API_URL=http://localhost:4000/api
npm run dev                 # http://localhost:5173
```

### Root convenience scripts

```bash
npm run dev:backend     # start the API in watch mode
npm run dev:frontend    # start the Vite dev server
npm run test:backend    # run the backend test suite
npm run db:init         # apply backend/db/schema.sql (idempotent)
npm run seed:admin      # seed an admin from backend/.env
npm run build:frontend  # production build of the SPA
```

### Logging in as an admin

Registration always creates a **normal user**. To obtain an admin account either:

1. Run `npm run seed:admin` (uses `ADMIN_EMAIL` / `ADMIN_PASSWORD` from
   `backend/.env`), then log in with those credentials, **or**
2. Insert/promote a user directly in the database by setting `role = 'admin'`.

---

## Environment variables

`backend/.env` (see `backend/.env.example`):

| Variable         | Description                                        | Default (dummy)                        |
| ---------------- | -------------------------------------------------- | -------------------------------------- |
| `PORT`           | API port                                           | `4000`                                 |
| `NODE_ENV`       | Environment                                        | `development`                          |
| `JWT_SECRET`     | Secret used to sign JWTs                           | `dummy-change-me-in-production`        |
| `JWT_EXPIRES_IN` | Token lifetime                                     | `1d`                                   |
| `DATABASE_URL`   | PostgreSQL connection string (**update manually**) | `postgresql://dummy_user:dummy_password@localhost:5432/dummy_events_db` |
| `PGHOST`/`PGPORT`/`PGUSER`/`PGPASSWORD`/`PGDATABASE` | Discrete PG settings (fallback if no `DATABASE_URL`) | dummy values |
| `DATABASE_SSL_CA` / `PGSSLROOTCERT` | Path to the PostgreSQL CA certificate. Aiven hosts default to `certs/aiven-ca.pem` | unset |
| `DATABASE_SSL_MODE` / `PGSSLMODE` | TLS mode override. Aiven always uses verified TLS; use `disable` only for local non-TLS PostgreSQL | unset |
| `ADMIN_NAME`     | Name for seeded admin                              | `Site Admin`                           |
| `ADMIN_EMAIL`    | Email for seeded admin                             | `admin@example.com`                    |
| `ADMIN_PASSWORD` | Password for seeded admin                          | `ChangeMe123!`                         |
| `CLIENT_ORIGIN`  | Allowed CORS origin(s), comma-separated            | `http://localhost:5173`                |

> **Important:** The database connection values are **dummy placeholders** and
> must be replaced manually before running against a real database.

`frontend/.env` (see `frontend/.env.example`):

| Variable       | Description          | Default                     |
| -------------- | -------------------- | --------------------------- |
| `VITE_API_URL` | Backend API base URL | `http://localhost:4000/api` |

---

## API reference

Base URL: `http://localhost:4000/api`

### Auth (public)

| Method | Endpoint             | Body                          | Success |
| ------ | -------------------- | ----------------------------- | ------- |
| POST   | `/auth/register`     | `{ name, email, password }`   | `201 { token, user }` |
| POST   | `/auth/login`        | `{ email, password }`         | `200 { token, user }` |

### Events

| Method | Endpoint                    | Auth    | Body / Query |
| ------ | --------------------------- | ------- | ------------ |
| GET    | `/events`                   | public  | - (upcoming only) |
| GET    | `/events/search`            | public  | `name, venue, category, from, to, minPrice, maxPrice` |
| GET    | `/events/:id`               | public  | - |
| POST   | `/events`                   | admin   | `{ eventCode, name, venue, category, dateTime, ticketPrice, seatsAvailable }` |
| PUT    | `/events/:id`               | admin   | any subset of the create fields |
| DELETE | `/events/:id`               | admin   | - |
| POST   | `/events/:id/add-seats`     | admin   | `{ seats }` |
| POST   | `/events/:id/book`          | user    | `{ tickets }` |

### Bookings

| Method | Endpoint                | Auth | Description                     |
| ------ | ----------------------- | ---- | ------------------------------- |
| GET    | `/bookings/me`          | user | Current user's bookings         |
| POST   | `/bookings/:id/cancel`  | user | Cancel own, not-yet-started booking |

Protected routes require the header `Authorization: Bearer <token>`.

### Error envelope

```json
{ "error": { "message": "Human readable message", "code": "bad_request", "details": { "field": "reason" } } }
```

Status codes used: `400` (validation / business rule), `401` (missing/invalid
token), `403` (not allowed), `404` (not found), `409` (conflict - duplicate code
or email), `500` (unexpected).

---

## Testing

The backend is built with TDD. Tests are hermetic: services are tested directly
against in-memory repositories, and routes are tested end-to-end with Supertest
against an app wired to in-memory repositories. No database is required.

```bash
cd backend
npm test              # run the suite
npm run test:coverage # with coverage
```

### Test report

```
 RUN  v2.1.9  backend

 ✓ tests/unit/bookingService.test.ts   (13 tests)
 ✓ tests/unit/eventService.test.ts     (15 tests)
 ✓ tests/unit/authService.test.ts      ( 6 tests)
 ✓ tests/integration/auth.routes.test.ts   ( 5 tests)
 ✓ tests/integration/booking.routes.test.ts ( 6 tests)
 ✓ tests/integration/event.routes.test.ts  (10 tests)

 Test Files  6 passed (6)
      Tests  55 passed (55)
   Duration  ~6.5s
```

Coverage focuses on the service and middleware layers (where the business rules
live). The Postgres repositories are thin SQL adapters implementing the same
interfaces that the in-memory repositories implement.

---

## Screenshots

Add your run screenshots to `docs/screenshots/` and reference them here, e.g.:

```
![Events dashboard](docs/screenshots/events.png)
![Booking modal](docs/screenshots/booking.png)
![My bookings](docs/screenshots/my-bookings.png)
![Admin console](docs/screenshots/admin.png)
```

Suggested captures: login/register, the events dashboard with filters, the
booking modal showing a computed total, the My Bookings page, and the admin
console (create/edit event + add seats).

---

## My AI Usage

### Tools used

- **opencode** (AI coding assistant running an LLM) - used end-to-end for this
  build.

### How I used it

- **Planning** - generated the initial implementation plan (`plan.txt`) and the
  layered architecture (routes -> services -> repository interfaces).
- **Scaffolding** - generated boilerplate for the Express app factory, routers,
  middleware, and the in-memory/PostgreSQL repository adapters.
- **Tests** - generated the Vitest/Supertest test cases covering the booking,
  event and auth business rules, which I reviewed and refined.
- **Frontend** - generated the React page/component structure, the typed fetch
  client and the Tailwind-based UI.
- **Documentation** - drafted this README and the environment templates.

### Reflection

Using AI accelerated the mechanical work - boilerplate, repetitive validation,
and test scaffolding - which let me focus on the domain rules and the
Red-Green-Refactor loop. The biggest value was speed on the API/UI skeleton and
the breadth of edge-case tests (e.g. seats unchanged on invalid bookings). The
main risk was over-trusting generated code, so every change was type-checked
(`tsc --noEmit`), built, and verified against the test suite. I used AI as an
accelerator while keeping the design decisions and the business-rule reasoning
under review.

> Full AI chat history for this assessment lives in the [`prompts/`](prompts/)
> folder, unedited, per the assessment requirements.

---

## Design decisions

- **Repository interfaces + DI** keep business rules independent of PostgreSQL,
  enabling fast hermetic tests (SOLID / dependency inversion).
- **Event listing and search are public** for a friendlier browsing experience;
  all **mutations** (create/update/delete/add-seats) are admin-only, and all
  **booking** actions require a logged-in user. This matches the intuitive UX of
  an events marketplace while keeping writes and bookings protected.
- **Registration always creates `user` accounts**; admins are provisioned out of
  band (seed script or direct DB promotion) so that role escalation cannot be
  self-served through the public API.
- **Atomic seat decrement** (`UPDATE ... WHERE seats_available >= n`) prevents
  overselling under concurrency in the PostgreSQL adapter.
- **DB connection strings are dummy by request** and must be updated manually.
