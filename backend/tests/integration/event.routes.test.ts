import { describe, expect, it } from "vitest";
import request from "supertest";
import {
  adminToken,
  buildTestApp,
  daysFromNow,
  registerAndLogin,
  sampleEvent,
} from "../helpers/testApp";

describe("Event routes", () => {
  it("GET /api/events lists only upcoming events", async () => {
    const ctx = buildTestApp();
    await ctx.events.create(sampleEvent({ eventCode: "PAST", dateTime: daysFromNow(-2) }));
    await ctx.events.create(sampleEvent({ eventCode: "FUTURE", dateTime: daysFromNow(3) }));

    const res = await request(ctx.app).get("/api/events");

    expect(res.status).toBe(200);
    const codes = res.body.events.map((e: { eventCode: string }) => e.eventCode);
    expect(codes).toContain("FUTURE");
    expect(codes).not.toContain("PAST");
  });

  it("GET /api/events/search filters by name", async () => {
    const ctx = buildTestApp();
    await ctx.events.create(sampleEvent({ eventCode: "JAZZ", name: "Jazz Night" }));
    await ctx.events.create(sampleEvent({ eventCode: "ROCK", name: "Rock Fest" }));

    const res = await request(ctx.app).get("/api/events/search").query({ name: "jazz" });

    expect(res.status).toBe(200);
    expect(res.body.events).toHaveLength(1);
    expect(res.body.events[0].eventCode).toBe("JAZZ");
  });

  it("POST /api/events requires authentication (401)", async () => {
    const ctx = buildTestApp();
    const res = await request(ctx.app).post("/api/events").send(sampleEvent());
    expect(res.status).toBe(401);
  });

  it("POST /api/events forbids non-admin users (403)", async () => {
    const ctx = buildTestApp();
    const token = await registerAndLogin(ctx.app);
    const res = await request(ctx.app)
      .post("/api/events")
      .set("Authorization", `Bearer ${token}`)
      .send(sampleEvent());

    expect(res.status).toBe(403);
  });

  it("POST /api/events creates an event for an admin (201)", async () => {
    const ctx = buildTestApp();
    const token = await adminToken(ctx);

    const res = await request(ctx.app)
      .post("/api/events")
      .set("Authorization", `Bearer ${token}`)
      .send(sampleEvent({ eventCode: "NEW-1" }));

    expect(res.status).toBe(201);
    expect(res.body.event.eventCode).toBe("NEW-1");
    expect(res.body.event.id).toBeTruthy();
  });

  it("POST /api/events rejects duplicate event codes (409)", async () => {
    const ctx = buildTestApp();
    const token = await adminToken(ctx);
    await ctx.events.create(sampleEvent({ eventCode: "DUP-9" }));

    const res = await request(ctx.app)
      .post("/api/events")
      .set("Authorization", `Bearer ${token}`)
      .send(sampleEvent({ eventCode: "dup-9" }));

    expect(res.status).toBe(409);
    expect(res.body.error.message).toMatch(/already exists/i);
  });

  it("PUT /api/events/:id updates an event for an admin", async () => {
    const ctx = buildTestApp();
    const token = await adminToken(ctx);
    const event = await ctx.events.create(sampleEvent());

    const res = await request(ctx.app)
      .put(`/api/events/${event.id}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ name: "Updated Name" });

    expect(res.status).toBe(200);
    expect(res.body.event.name).toBe("Updated Name");
  });

  it("DELETE /api/events/:id removes an event (204)", async () => {
    const ctx = buildTestApp();
    const token = await adminToken(ctx);
    const event = await ctx.events.create(sampleEvent());

    const res = await request(ctx.app)
      .delete(`/api/events/${event.id}`)
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(204);
    const after = await request(ctx.app).get(`/api/events/${event.id}`);
    expect(after.status).toBe(404);
  });

  it("POST /api/events/:id/add-seats adds seats for an admin", async () => {
    const ctx = buildTestApp();
    const token = await adminToken(ctx);
    const event = await ctx.events.create(sampleEvent({ seatsAvailable: 10 }));

    const res = await request(ctx.app)
      .post(`/api/events/${event.id}/add-seats`)
      .set("Authorization", `Bearer ${token}`)
      .send({ seats: 50 });

    expect(res.status).toBe(200);
    expect(res.body.event.seatsAvailable).toBe(60);
  });

  it("POST /api/events/:id/add-seats forbids non-admins (403)", async () => {
    const ctx = buildTestApp();
    const token = await registerAndLogin(ctx.app);
    const event = await ctx.events.create(sampleEvent());

    const res = await request(ctx.app)
      .post(`/api/events/${event.id}/add-seats`)
      .set("Authorization", `Bearer ${token}`)
      .send({ seats: 5 });

    expect(res.status).toBe(403);
  });

  it("DELETE /api/events/:id refuses when the event has bookings (409)", async () => {
    const ctx = buildTestApp();
    const admin = await adminToken(ctx);
    const bookerToken = await registerAndLogin(ctx.app, "booker@example.com");
    const event = await ctx.events.create(sampleEvent({ seatsAvailable: 10 }));

    await request(ctx.app)
      .post(`/api/events/${event.id}/book`)
      .set("Authorization", `Bearer ${bookerToken}`)
      .send({ tickets: 1 });

    const res = await request(ctx.app)
      .delete(`/api/events/${event.id}`)
      .set("Authorization", `Bearer ${admin}`);

    expect(res.status).toBe(409);

    const stillThere = await request(ctx.app).get(`/api/events/${event.id}`);
    expect(stillThere.status).toBe(200);
  });

  it("PUT /api/events/:id cannot overwrite seatsAvailable (capacity is add-seats only)", async () => {
    const ctx = buildTestApp();
    const admin = await adminToken(ctx);
    const event = await ctx.events.create(sampleEvent({ seatsAvailable: 100 }));

    const res = await request(ctx.app)
      .put(`/api/events/${event.id}`)
      .set("Authorization", `Bearer ${admin}`)
      .send({ name: "Renamed", seatsAvailable: 5 });

    expect(res.status).toBe(200);
    expect(res.body.event.name).toBe("Renamed");
    expect(res.body.event.seatsAvailable).toBe(100);
  });

  it("POST /api/events rejects a past date (400)", async () => {
    const ctx = buildTestApp();
    const admin = await adminToken(ctx);

    const res = await request(ctx.app)
      .post("/api/events")
      .set("Authorization", `Bearer ${admin}`)
      .send(sampleEvent({ dateTime: daysFromNow(-1) }));

    expect(res.status).toBe(400);
  });
});
