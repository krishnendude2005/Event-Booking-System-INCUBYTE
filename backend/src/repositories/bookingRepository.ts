import type { Booking, BookingWithEvent, Event } from "../domain/types";

export interface CreateBookingWithSeatsInput {
  userId: string;
  eventId: string;
  tickets: number;
  now: Date;
}

export type BookingWriteError =
  | { kind: "event_not_found" }
  | { kind: "event_started" }
  | { kind: "insufficient_seats"; seatsAvailable?: number };

export type BookingWriteResult =
  | { ok: true; booking: Booking; event: Event }
  | { ok: false; error: BookingWriteError };

export type CancelBookingError =
  | { kind: "not_found" }
  | { kind: "forbidden" }
  | { kind: "already_cancelled" }
  | { kind: "event_started" }
  | { kind: "event_missing" };

export type CancelBookingResult =
  | { ok: true; booking: Booking; event: Event }
  | { ok: false; error: CancelBookingError };

export interface BookingRepository {
  findById(id: string): Promise<Booking | null>;
  findByUser(userId: string): Promise<BookingWithEvent[]>;

  /**
   * Atomically reserve seats and create a booking. The seat decrement and the
   * booking insert must succeed or fail together (single transaction), so a
   * failure can never leak inventory. Re-validates availability, the event
   * start time and the price inside the transaction.
   */
  createWithSeats(input: CreateBookingWithSeatsInput): Promise<BookingWriteResult>;

  /**
   * Atomically cancel an owner's booking and release its seats exactly once.
   * Concurrent/repeated calls must be safe: only the first transition from
   * `confirmed` increments availability.
   */
  cancelOwned(
    bookingId: string,
    userId: string,
    now: Date,
  ): Promise<CancelBookingResult>;

  /** True when at least one booking (any status) references the event. */
  existsByEvent(eventId: string): Promise<boolean>;
}
