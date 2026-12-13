import type { Booking, BookingWithEvent } from "../../domain/types";
import type {
  BookingRepository,
  BookingWriteResult,
  CancelBookingResult,
  CreateBookingWithSeatsInput,
} from "../bookingRepository";
import type { EventRepository } from "../eventRepository";
import { generateId } from "../../utils/id";

function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export class InMemoryBookingRepository implements BookingRepository {
  private readonly bookings = new Map<string, Booking>();

  constructor(private readonly events: EventRepository) {}

  async findById(id: string): Promise<Booking | null> {
    return this.bookings.get(id) ?? null;
  }

  async findByUser(userId: string): Promise<BookingWithEvent[]> {
    const result: BookingWithEvent[] = [];
    for (const booking of this.bookings.values()) {
      if (booking.userId !== userId) {
        continue;
      }
      const event = await this.events.findById(booking.eventId);
      result.push({ ...booking, event });
    }
    return result.sort((a, b) => b.bookedAt.getTime() - a.bookedAt.getTime());
  }

  async createWithSeats(
    input: CreateBookingWithSeatsInput,
  ): Promise<BookingWriteResult> {
    const event = await this.events.findById(input.eventId);
    if (!event) {
      return { ok: false, error: { kind: "event_not_found" } };
    }
    if (event.dateTime.getTime() <= input.now.getTime()) {
      return { ok: false, error: { kind: "event_started" } };
    }

    const updatedEvent = await this.events.decrementSeats(
      input.eventId,
      input.tickets,
    );
    if (!updatedEvent) {
      return {
        ok: false,
        error: {
          kind: "insufficient_seats",
          seatsAvailable: event.seatsAvailable,
        },
      };
    }

    const booking: Booking = {
      id: generateId(),
      userId: input.userId,
      eventId: input.eventId,
      tickets: input.tickets,
      totalPrice: roundCurrency(event.ticketPrice * input.tickets),
      status: "confirmed",
      bookedAt: new Date(),
    };
    this.bookings.set(booking.id, booking);

    return { ok: true, booking, event: updatedEvent };
  }

  async cancelOwned(
    bookingId: string,
    userId: string,
    now: Date,
  ): Promise<CancelBookingResult> {
    // Claim the state transition synchronously, before any `await`, so two
    // concurrent cancels cannot both restore seats (mirrors a row lock).
    const existing = this.bookings.get(bookingId);
    if (!existing) {
      return { ok: false, error: { kind: "not_found" } };
    }
    if (existing.userId !== userId) {
      return { ok: false, error: { kind: "forbidden" } };
    }
    if (existing.status === "cancelled") {
      return { ok: false, error: { kind: "already_cancelled" } };
    }

    const cancelled: Booking = { ...existing, status: "cancelled" };
    this.bookings.set(bookingId, cancelled);

    const event = await this.events.findById(existing.eventId);
    if (!event) {
      this.bookings.set(bookingId, existing);
      return { ok: false, error: { kind: "event_missing" } };
    }
    if (event.dateTime.getTime() <= now.getTime()) {
      this.bookings.set(bookingId, existing);
      return { ok: false, error: { kind: "event_started" } };
    }

    const restored = await this.events.incrementSeats(
      existing.eventId,
      existing.tickets,
    );

    return { ok: true, booking: cancelled, event: restored ?? event };
  }

  async existsByEvent(eventId: string): Promise<boolean> {
    for (const booking of this.bookings.values()) {
      if (booking.eventId === eventId) {
        return true;
      }
    }
    return false;
  }
}
