import { beforeEach, describe, expect, it } from "vitest";
import { BookingService } from "../../src/services/bookingService";
import { InMemoryEventRepository } from "../../src/repositories/inMemory/inMemoryEventRepository";
import { InMemoryBookingRepository } from "../../src/repositories/inMemory/inMemoryBookingRepository";
import type { CreateEventInput } from "../../src/domain/types";
import { daysFromNow, sampleEvent } from "../helpers/testApp";

describe("BookingService", () => {
  let events: InMemoryEventRepository;
  let bookings: InMemoryBookingRepository;
  let service: BookingService;

  beforeEach(() => {
    events = new InMemoryEventRepository();
    bookings = new InMemoryBookingRepository(events);
    service = new BookingService(bookings, events);
  });

  async function makeEvent(overrides: Partial<CreateEventInput> = {}) {
    return events.create(sampleEvent(overrides));
  }

  describe("book", () => {
    it("creates a confirmed booking, snapshots the total price and decrements seats", async () => {
      const event = await makeEvent({ ticketPrice: 19.99, seatsAvailable: 10 });

      const booking = await service.book("user-1", event.id, 3);

      expect(booking.status).toBe("confirmed");
      expect(booking.tickets).toBe(3);
      expect(booking.totalPrice).toBe(59.97);
      expect(booking.event?.seatsAvailable).toBe(7);

      const reloaded = await events.findById(event.id);
      expect(reloaded?.seatsAvailable).toBe(7);
    });

    it.each([0, -2, 1.5])(
      "rejects a non-positive/non-integer ticket count (%s) with 400 and keeps seats",
      async (tickets) => {
        const event = await makeEvent({ seatsAvailable: 10 });
        await expect(
          service.book("user-1", event.id, tickets as number),
        ).rejects.toMatchObject({ statusCode: 400 });
        const reloaded = await events.findById(event.id);
        expect(reloaded?.seatsAvailable).toBe(10);
      },
    );

    it("rejects booking more tickets than available (400) and keeps seats", async () => {
      const event = await makeEvent({ seatsAvailable: 5 });
      await expect(
        service.book("user-1", event.id, 6),
      ).rejects.toMatchObject({ statusCode: 400 });
      const reloaded = await events.findById(event.id);
      expect(reloaded?.seatsAvailable).toBe(5);
    });

    it("rejects booking an event that already started (400)", async () => {
      const event = await makeEvent({ dateTime: daysFromNow(-1) });
      await expect(
        service.book("user-1", event.id, 1),
      ).rejects.toMatchObject({ statusCode: 400 });
    });

    it("throws 404 for a missing event", async () => {
      await expect(
        service.book("user-1", "missing", 1),
      ).rejects.toMatchObject({ statusCode: 404 });
    });
  });

  describe("listMine", () => {
    it("returns only the current user's bookings with event details", async () => {
      const event = await makeEvent({ seatsAvailable: 20 });
      await service.book("user-1", event.id, 2);
      await service.book("user-2", event.id, 1);

      const mine = await service.listMine("user-1");
      expect(mine).toHaveLength(1);
      expect(mine[0]?.event?.id).toBe(event.id);
    });
  });

  describe("cancel", () => {
    it("cancels the booking and returns tickets to seats available", async () => {
      const event = await makeEvent({ seatsAvailable: 10 });
      const booking = await service.book("user-1", event.id, 4);
      expect((await events.findById(event.id))?.seatsAvailable).toBe(6);

      const cancelled = await service.cancel("user-1", booking.id);
      expect(cancelled.status).toBe("cancelled");
      expect((await events.findById(event.id))?.seatsAvailable).toBe(10);
    });

    it("rejects cancelling another user's booking (403)", async () => {
      const event = await makeEvent({ seatsAvailable: 10 });
      const booking = await service.book("user-1", event.id, 2);
      await expect(
        service.cancel("user-2", booking.id),
      ).rejects.toMatchObject({ statusCode: 403 });
    });

    it("rejects cancelling twice (400)", async () => {
      const event = await makeEvent({ seatsAvailable: 10 });
      const booking = await service.book("user-1", event.id, 2);
      await service.cancel("user-1", booking.id);
      await expect(
        service.cancel("user-1", booking.id),
      ).rejects.toMatchObject({ statusCode: 400 });
    });

    it("rejects cancelling after the event has started (400)", async () => {
      const event = await makeEvent({ dateTime: daysFromNow(1), seatsAvailable: 10 });
      const booking = await service.book("user-1", event.id, 2);
      const afterStart = daysFromNow(2);
      await expect(
        service.cancel("user-1", booking.id, afterStart),
      ).rejects.toMatchObject({ statusCode: 400 });
    });

    it("throws 404 for a missing booking", async () => {
      await expect(
        service.cancel("user-1", "missing"),
      ).rejects.toMatchObject({ statusCode: 404 });
    });
  });
});
