import { ApiError } from "../domain/errors";
import type {
  CreateEventInput,
  Event,
  EventSearchFilters,
  Role,
  UpdateEventInput,
} from "../domain/types";
import type { EventRepository } from "../repositories/eventRepository";
import type { BookingRepository } from "../repositories/bookingRepository";

export interface Actor {
  id: string;
  role: Role;
}

function assertAdmin(actor: Actor): void {
  if (actor.role !== "admin") {
    throw ApiError.forbidden("Only administrators can perform this action.");
  }
}

export class EventService {
  constructor(
    private readonly events: EventRepository,
    private readonly bookings?: BookingRepository,
  ) {}

  async listUpcoming(now: Date = new Date()): Promise<Event[]> {
    return this.events.findUpcoming(now);
  }

  async search(
    filters: EventSearchFilters,
    now: Date = new Date(),
  ): Promise<Event[]> {
    return this.events.search(filters, now);
  }

  async getById(id: string): Promise<Event> {
    const event = await this.events.findById(id);
    if (!event) {
      throw ApiError.notFound("Event not found.");
    }
    return event;
  }

  async create(actor: Actor, input: CreateEventInput): Promise<Event> {
    assertAdmin(actor);
    await this.ensureCodeAvailable(input.eventCode);
    return this.events.create(input);
  }

  async update(
    actor: Actor,
    id: string,
    input: UpdateEventInput,
  ): Promise<Event> {
    assertAdmin(actor);

    const existing = await this.events.findById(id);
    if (!existing) {
      throw ApiError.notFound("Event not found.");
    }

    if (
      input.eventCode !== undefined &&
      input.eventCode.trim().toUpperCase() !== existing.eventCode.toUpperCase()
    ) {
      await this.ensureCodeAvailable(input.eventCode, id);
    }

    const updated = await this.events.update(id, input);
    if (!updated) {
      throw ApiError.notFound("Event not found.");
    }
    return updated;
  }

  async remove(actor: Actor, id: string): Promise<void> {
    assertAdmin(actor);
    const existing = await this.events.findById(id);
    if (!existing) {
      throw ApiError.notFound("Event not found.");
    }
    // Deleting an event with the ON DELETE CASCADE foreign key would silently
    // erase every booking (and its history). Refuse instead and ask the admin
    // to cancel the event via a dedicated workflow in a later phase.
    if (this.bookings && (await this.bookings.existsByEvent(id))) {
      throw ApiError.conflict(
        "This event has bookings and cannot be deleted. Cancel the event instead.",
      );
    }
    await this.events.delete(id);
  }

  async addSeats(actor: Actor, id: string, seats: number): Promise<Event> {
    assertAdmin(actor);

    if (!Number.isInteger(seats) || seats < 1) {
      throw ApiError.badRequest("Number of seats must be a whole number of at least 1.");
    }

    const updated = await this.events.incrementSeats(id, seats);
    if (!updated) {
      throw ApiError.notFound("Event not found.");
    }
    return updated;
  }

  private async ensureCodeAvailable(
    eventCode: string,
    ignoreEventId?: string,
  ): Promise<void> {
    const conflict = await this.events.findByCode(eventCode);
    if (conflict && conflict.id !== ignoreEventId) {
      throw ApiError.conflict(
        `An event with code "${eventCode.toUpperCase()}" already exists.`,
      );
    }
  }
}
