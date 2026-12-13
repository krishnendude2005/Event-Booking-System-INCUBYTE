import { describe, expect, it } from "vitest";
import request from "supertest";
import { buildTestApp, registerAndLogin, sampleEvent } from "../helpers/testApp";

describe("Booking routes", () => {
  it("POST /api/events/:id/book creates a booking and decrements seats", async () => {
    const ctx = buildTestApp();
    const token = await registerAndLogin(ctx.app);
    const event = await ctx.events.create(sampleEvent({ seatsAvailable: 10 }));

    const res = await request(ctx.app)
      .post(`/api/events/${event.id}/book`)
      .set("Authorization", `Bearer ${token}`)
      .send({ tickets: 2 });

    expect(res.status).toBe(201);
    expect(res.body.booking.status).toBe("confirmed");
    expect(res.body.booking.tickets).toBe(2);

    const eventRes = await request(ctx.app).get(`/api/events/${event.id}`);
    expect(eventRes.body.event.seatsAvailable).toBe(8);
  });

  it("POST /api/events/:id/book requires authentication (401)", async () => {
    const ctx = buildTestApp();
    const event = await ctx.events.create(sampleEvent());
    const res = await request(ctx.app)
      .post(`/api/events/${event.id}/book`)
      .send({ tickets: 1 });
    expect(res.status).toBe(401);
  });

  it("POST /api/events/:id/book rejects booking more than available (400)", async () => {
    const ctx = buildTestApp();
    const token = await registerAndLogin(ctx.app);
    const event = await ctx.events.create(sampleEvent({ seatsAvailable: 3 }));

    const res = await request(ctx.app)
      .post(`/api/events/${event.id}/book`)
      .set("Authorization", `Bearer ${token}`)
      .send({ tickets: 4 });

    expect(res.status).toBe(400);
    const eventRes = await request(ctx.app).get(`/api/events/${event.id}`);
    expect(eventRes.body.event.seatsAvailable).toBe(3);
  });

  it("GET /api/bookings/me returns the user's bookings", async () => {
    const ctx = buildTestApp();
    const token = await registerAndLogin(ctx.app);
    const event = await ctx.events.create(sampleEvent({ seatsAvailable: 10 }));

    await request(ctx.app)
      .post(`/api/events/${event.id}/book`)
      .set("Authorization", `Bearer ${token}`)
      .send({ tickets: 1 });

    const res = await request(ctx.app)
      .get("/api/bookings/me")
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.bookings).toHaveLength(1);
    expect(res.body.bookings[0].event.id).toBe(event.id);
  });

  it("POST /api/bookings/:id/cancel cancels and restores seats", async () => {
    const ctx = buildTestApp();
    const token = await registerAndLogin(ctx.app);
    const event = await ctx.events.create(sampleEvent({ seatsAvailable: 10 }));

    const booked = await request(ctx.app)
      .post(`/api/events/${event.id}/book`)
      .set("Authorization", `Bearer ${token}`)
      .send({ tickets: 3 });

    const res = await request(ctx.app)
      .post(`/api/bookings/${booked.body.booking.id}/cancel`)
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.booking.status).toBe("cancelled");

    const eventRes = await request(ctx.app).get(`/api/events/${event.id}`);
    expect(eventRes.body.event.seatsAvailable).toBe(10);
  });

  it("POST /api/bookings/:id/cancel forbids cancelling another user's booking (403)", async () => {
    const ctx = buildTestApp();
    const ownerToken = await registerAndLogin(ctx.app, "owner@example.com");
    const otherToken = await registerAndLogin(ctx.app, "other@example.com");
    const event = await ctx.events.create(sampleEvent({ seatsAvailable: 10 }));

    const booked = await request(ctx.app)
      .post(`/api/events/${event.id}/book`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ tickets: 2 });

    const res = await request(ctx.app)
      .post(`/api/bookings/${booked.body.booking.id}/cancel`)
      .set("Authorization", `Bearer ${otherToken}`);

    expect(res.status).toBe(403);
  });
});
