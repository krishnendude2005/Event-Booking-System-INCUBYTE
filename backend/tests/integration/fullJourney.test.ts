import { describe, expect, it } from "vitest";
import request from "supertest";
import type { Express } from "express";
import {
  adminToken,
  buildTestApp,
  daysFromNow,
  sampleEvent,
} from "../helpers/testApp";

async function register(app: Express, email: string): Promise<string> {
  const res = await request(app).post("/api/auth/register").send({
    name: email.split("@")[0],
    email,
    password: "secret123",
  });
  expect(res.status).toBe(201);
  return res.body.token as string;
}

describe("Full booking journey", () => {
  it("covers register -> admin CRUD -> search -> book -> cancel -> restore end to end", async () => {
    const ctx = buildTestApp();
    const aliceToken = await register(ctx.app, "alice@example.com");
    const bobToken = await register(ctx.app, "bob@example.com");
    const admin = await adminToken(ctx);

    const created = await request(ctx.app)
      .post("/api/events")
      .set("Authorization", `Bearer ${admin}`)
      .send(
        sampleEvent({
          eventCode: "LIVE-1",
          name: "Jazz Night",
          seatsAvailable: 10,
          ticketPrice: 25,
        }),
      );
    expect(created.status).toBe(201);
    const eventId = created.body.event.id as string;

    const listed = await request(ctx.app).get("/api/events");
    expect(listed.body.events.map((e: { id: string }) => e.id)).toContain(eventId);

    const found = await request(ctx.app)
      .get("/api/events/search")
      .query({ name: "jazz", minPrice: 10, maxPrice: 30 });
    expect(found.body.events).toHaveLength(1);
    expect(found.body.events[0].id).toBe(eventId);

    const tooExpensive = await request(ctx.app)
      .get("/api/events/search")
      .query({ minPrice: 100 });
    expect(tooExpensive.body.events).toHaveLength(0);

    const aliceBooking = await request(ctx.app)
      .post(`/api/events/${eventId}/book`)
      .set("Authorization", `Bearer ${aliceToken}`)
      .send({ tickets: 4 });
    expect(aliceBooking.status).toBe(201);
    expect(aliceBooking.body.booking.totalPrice).toBe(100);
    expect(aliceBooking.body.booking.event.seatsAvailable).toBe(6);

    const bobBooking = await request(ctx.app)
      .post(`/api/events/${eventId}/book`)
      .set("Authorization", `Bearer ${bobToken}`)
      .send({ tickets: 3 });
    expect(bobBooking.status).toBe(201);
    expect(bobBooking.body.booking.totalPrice).toBe(75);
    expect(bobBooking.body.booking.event.seatsAvailable).toBe(3);

    const oversell = await request(ctx.app)
      .post(`/api/events/${eventId}/book`)
      .set("Authorization", `Bearer ${bobToken}`)
      .send({ tickets: 4 });
    expect(oversell.status).toBe(400);
    const afterOversell = await request(ctx.app).get(`/api/events/${eventId}`);
    expect(afterOversell.body.event.seatsAvailable).toBe(3);

    const wrongOwner = await request(ctx.app)
      .post(`/api/bookings/${aliceBooking.body.booking.id}/cancel`)
      .set("Authorization", `Bearer ${bobToken}`);
    expect(wrongOwner.status).toBe(403);

    const cancelled = await request(ctx.app)
      .post(`/api/bookings/${aliceBooking.body.booking.id}/cancel`)
      .set("Authorization", `Bearer ${aliceToken}`);
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.booking.status).toBe("cancelled");
    expect(cancelled.body.booking.event.seatsAvailable).toBe(7);

    const twice = await request(ctx.app)
      .post(`/api/bookings/${aliceBooking.body.booking.id}/cancel`)
      .set("Authorization", `Bearer ${aliceToken}`);
    expect(twice.status).toBe(400);
    const afterTwice = await request(ctx.app).get(`/api/events/${eventId}`);
    expect(afterTwice.body.event.seatsAvailable).toBe(7);

    const toppedUp = await request(ctx.app)
      .post(`/api/events/${eventId}/add-seats`)
      .set("Authorization", `Bearer ${admin}`)
      .send({ seats: 5 });
    expect(toppedUp.status).toBe(200);
    expect(toppedUp.body.event.seatsAvailable).toBe(12);

    const updated = await request(ctx.app)
      .put(`/api/events/${eventId}`)
      .set("Authorization", `Bearer ${admin}`)
      .send({ name: "Jazz Night Deluxe" });
    expect(updated.status).toBe(200);
    expect(updated.body.event.name).toBe("Jazz Night Deluxe");

    const duplicateCode = await request(ctx.app)
      .post("/api/events")
      .set("Authorization", `Bearer ${admin}`)
      .send(sampleEvent({ eventCode: "live-1", name: "Another" }));
    expect(duplicateCode.status).toBe(409);

    const asUser = await request(ctx.app)
      .post("/api/events")
      .set("Authorization", `Bearer ${aliceToken}`)
      .send(sampleEvent({ eventCode: "NOPE" }));
    expect(asUser.status).toBe(403);

    const anonymous = await request(ctx.app)
      .post("/api/events")
      .send(sampleEvent({ eventCode: "NOPE" }));
    expect(anonymous.status).toBe(401);

    const past = await ctx.events.create(
      sampleEvent({ eventCode: "PAST-1", dateTime: daysFromNow(-1) }),
    );
    const pastBooking = await request(ctx.app)
      .post(`/api/events/${past.id}/book`)
      .set("Authorization", `Bearer ${bobToken}`)
      .send({ tickets: 1 });
    expect(pastBooking.status).toBe(400);

    // Deleting an event that still has bookings must be refused to preserve
    // booking history (audit finding F-04).
    const blockedDelete = await request(ctx.app)
      .delete(`/api/events/${eventId}`)
      .set("Authorization", `Bearer ${admin}`);
    expect(blockedDelete.status).toBe(409);

    // An event with no bookings can still be deleted, then 404s.
    const emptyEvent = await ctx.events.create(
      sampleEvent({ eventCode: "EMPTY-1" }),
    );
    const deleted = await request(ctx.app)
      .delete(`/api/events/${emptyEvent.id}`)
      .set("Authorization", `Bearer ${admin}`);
    expect(deleted.status).toBe(204);
    const gone = await request(ctx.app).get(`/api/events/${emptyEvent.id}`);
    expect(gone.status).toBe(404);
  });
});
