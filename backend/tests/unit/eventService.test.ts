import { beforeEach, describe, expect, it } from "vitest";
import { EventService, type Actor } from "../../src/services/eventService";
import { InMemoryEventRepository } from "../../src/repositories/inMemory/inMemoryEventRepository";
import { ApiError } from "../../src/domain/errors";
import { daysFromNow, sampleEvent } from "../helpers/testApp";

const admin: Actor = { id: "admin-1", role: "admin" };
const user: Actor = { id: "user-1", role: "user" };

describe("EventService", () => {
  let repo: InMemoryEventRepository;
  let service: EventService;

  beforeEach(() => {
    repo = new InMemoryEventRepository();
    service = new EventService(repo);
  });

  describe("create", () => {
    it("lets an admin create an event", async () => {
      const event = await service.create(admin, sampleEvent({ eventCode: "abc" }));
      expect(event.id).toBeTruthy();
      expect(event.eventCode).toBe("ABC");
    });

    it("rejects a non-admin actor with 403", async () => {
      await expect(
        service.create(user, sampleEvent()),
      ).rejects.toMatchObject({ statusCode: 403 });
    });

    it("rejects a duplicate event code with 409 (case-insensitive)", async () => {
      await service.create(admin, sampleEvent({ eventCode: "DUP-1" }));
      await expect(
        service.create(admin, sampleEvent({ eventCode: "dup-1" })),
      ).rejects.toMatchObject({ statusCode: 409 });
    });
  });

  describe("list & search", () => {
    it("lists only upcoming events, sorted by date", async () => {
      await service.create(admin, sampleEvent({ eventCode: "PAST", dateTime: daysFromNow(-1) }));
      const later = await service.create(
        admin,
        sampleEvent({ eventCode: "LATER", dateTime: daysFromNow(20) }),
      );
      const sooner = await service.create(
        admin,
        sampleEvent({ eventCode: "SOONER", dateTime: daysFromNow(2) }),
      );

      const events = await service.listUpcoming();
      expect(events.map((e) => e.eventCode)).toEqual([sooner.eventCode, later.eventCode]);
    });

    it("filters by name, venue, category, price and date range", async () => {
      await service.create(
        admin,
        sampleEvent({
          eventCode: "JAZZ",
          name: "Jazz Night",
          venue: "Blue Hall",
          category: "concert",
          ticketPrice: 80,
          dateTime: daysFromNow(5),
        }),
      );
      await service.create(
        admin,
        sampleEvent({
          eventCode: "TECH",
          name: "Tech Conference",
          venue: "Convention Center",
          category: "conference",
          ticketPrice: 200,
          dateTime: daysFromNow(30),
        }),
      );

      const byName = await service.search({ name: "jazz" });
      expect(byName.map((e) => e.eventCode)).toEqual(["JAZZ"]);

      const byVenue = await service.search({ venue: "convention" });
      expect(byVenue.map((e) => e.eventCode)).toEqual(["TECH"]);

      const byCategory = await service.search({ category: "conference" });
      expect(byCategory.map((e) => e.eventCode)).toEqual(["TECH"]);

      const byPrice = await service.search({ minPrice: 100 });
      expect(byPrice.map((e) => e.eventCode)).toEqual(["TECH"]);

      const byRange = await service.search({
        from: daysFromNow(1),
        to: daysFromNow(10),
      });
      expect(byRange.map((e) => e.eventCode)).toEqual(["JAZZ"]);
    });
  });

  describe("update", () => {
    it("updates an event as admin", async () => {
      const created = await service.create(admin, sampleEvent());
      const updated = await service.update(admin, created.id, { name: "Renamed" });
      expect(updated.name).toBe("Renamed");
    });

    it("throws 404 for a missing event", async () => {
      await expect(
        service.update(admin, "missing", { name: "x" }),
      ).rejects.toMatchObject({ statusCode: 404 });
    });

    it("allows keeping the same event code", async () => {
      const created = await service.create(admin, sampleEvent({ eventCode: "KEEP-1" }));
      const updated = await service.update(admin, created.id, {
        eventCode: "keep-1",
        name: "Still fine",
      });
      expect(updated.eventCode).toBe("KEEP-1");
    });

    it("rejects changing to another event's code with 409", async () => {
      await service.create(admin, sampleEvent({ eventCode: "OTHER" }));
      const created = await service.create(admin, sampleEvent({ eventCode: "MINE" }));
      await expect(
        service.update(admin, created.id, { eventCode: "OTHER" }),
      ).rejects.toMatchObject({ statusCode: 409 });
    });

    it("rejects non-admin with 403", async () => {
      const created = await service.create(admin, sampleEvent());
      await expect(
        service.update(user, created.id, { name: "nope" }),
      ).rejects.toMatchObject({ statusCode: 403 });
    });
  });

  describe("delete", () => {
    it("deletes as admin and 404s afterwards", async () => {
      const created = await service.create(admin, sampleEvent());
      await service.remove(admin, created.id);
      await expect(service.getById(created.id)).rejects.toBeInstanceOf(ApiError);
    });

    it("rejects non-admin with 403", async () => {
      const created = await service.create(admin, sampleEvent());
      await expect(service.remove(user, created.id)).rejects.toMatchObject({
        statusCode: 403,
      });
    });
  });

  describe("addSeats", () => {
    it("increments the seats available", async () => {
      const created = await service.create(
        admin,
        sampleEvent({ seatsAvailable: 10 }),
      );
      const updated = await service.addSeats(admin, created.id, 50);
      expect(updated.seatsAvailable).toBe(60);
    });

    it("rejects invalid seat counts with 400", async () => {
      const created = await service.create(admin, sampleEvent());
      await expect(
        service.addSeats(admin, created.id, 0),
      ).rejects.toMatchObject({ statusCode: 400 });
      await expect(
        service.addSeats(admin, created.id, 1.5),
      ).rejects.toMatchObject({ statusCode: 400 });
    });

    it("rejects non-admin with 403", async () => {
      const created = await service.create(admin, sampleEvent());
      await expect(
        service.addSeats(user, created.id, 5),
      ).rejects.toMatchObject({ statusCode: 403 });
    });
  });
});
