import { ApiError } from "../domain/errors";
import type { BookingWithEvent } from "../domain/types";
import type { BookingRepository } from "../repositories/bookingRepository";
import type { EventRepository } from "../repositories/eventRepository";

export class BookingService {
  constructor(
    private readonly bookings: BookingRepository,
    private readonly events: EventRepository,
  ) {}

  async book(
    userId: string,
    eventId: string,
    tickets: number,
    now: Date = new Date(),
  ): Promise<BookingWithEvent> {
    if (!Number.isInteger(tickets) || tickets < 1) {
      throw ApiError.badRequest(
        "Number of tickets must be a whole number of at least 1.",
      );
    }

    const event = await this.events.findById(eventId);
    if (!event) {
      throw ApiError.notFound("Event not found.");
    }

    if (event.dateTime.getTime() <= now.getTime()) {
      throw ApiError.badRequest(
        "This event has already started and can no longer be booked.",
      );
    }

    if (tickets > event.seatsAvailable) {
      throw ApiError.badRequest(
        `Not enough seats available. Only ${event.seatsAvailable} seat(s) left.`,
      );
    }

    // The pre-checks above give friendly errors; the atomic operation below is
    // authoritative and re-validates inside a single transaction so a failure
    // can never leak inventory or oversell under concurrency.
    const result = await this.bookings.createWithSeats({
      userId,
      eventId,
      tickets,
      now,
    });

    if (!result.ok) {
      switch (result.error.kind) {
        case "event_not_found":
          throw ApiError.notFound("Event not found.");
        case "event_started":
          throw ApiError.badRequest(
            "This event has already started and can no longer be booked.",
          );
        case "insufficient_seats":
          throw ApiError.badRequest(
            "Not enough seats available. Please try a smaller number of tickets.",
          );
      }
    }

    return { ...result.booking, event: result.event };
  }

  async listMine(userId: string): Promise<BookingWithEvent[]> {
    return this.bookings.findByUser(userId);
  }

  async cancel(
    userId: string,
    bookingId: string,
    now: Date = new Date(),
  ): Promise<BookingWithEvent> {
    // Atomic cancel + seat release: the guarded status transition and the
    // availability increment happen in one transaction, so seats are released
    // exactly once even under concurrent/repeated cancellation requests.
    const result = await this.bookings.cancelOwned(bookingId, userId, now);

    if (!result.ok) {
      switch (result.error.kind) {
        case "not_found":
          throw ApiError.notFound("Booking not found.");
        case "forbidden":
          throw ApiError.forbidden("You can only cancel your own bookings.");
        case "already_cancelled":
          throw ApiError.badRequest("This booking has already been cancelled.");
        case "event_started":
          throw ApiError.badRequest(
            "This event has already started; bookings can no longer be cancelled.",
          );
        case "event_missing":
          throw ApiError.notFound(
            "The event for this booking no longer exists.",
          );
      }
    }

    return { ...result.booking, event: result.event };
  }
}
