import type {
  Booking,
  BookingStatus,
  BookingWithEvent,
  Event,
} from "../../domain/types";
import type {
  BookingRepository,
  BookingWriteResult,
  CancelBookingResult,
  CreateBookingWithSeatsInput,
} from "../bookingRepository";
import { getPool, withTransaction } from "../../db/pool";
import { mapEvent, type EventRow } from "./postgresEventRepository";

function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

interface BookingRow {
  id: string;
  user_id: string;
  event_id: string;
  tickets: number;
  total_price: string;
  status: BookingStatus;
  booked_at: Date;
}

interface BookingJoinRow extends BookingRow {
  e_id: string | null;
  e_event_code: string | null;
  e_name: string | null;
  e_venue: string | null;
  e_category: string | null;
  e_date_time: Date | null;
  e_ticket_price: string | null;
  e_seats_available: number | null;
  e_created_at: Date | null;
  e_updated_at: Date | null;
}

function mapBooking(row: BookingRow): Booking {
  return {
    id: row.id,
    userId: row.user_id,
    eventId: row.event_id,
    tickets: row.tickets,
    totalPrice: Number(row.total_price),
    status: row.status,
    bookedAt: row.booked_at,
  };
}

function mapJoinedEvent(row: BookingJoinRow): Event | null {
  if (!row.e_id || !row.e_event_code) {
    return null;
  }
  return {
    id: row.e_id,
    eventCode: row.e_event_code,
    name: row.e_name ?? "",
    venue: row.e_venue ?? "",
    category: row.e_category ?? "",
    dateTime: row.e_date_time ?? new Date(0),
    ticketPrice: Number(row.e_ticket_price ?? 0),
    seatsAvailable: row.e_seats_available ?? 0,
    createdAt: row.e_created_at ?? new Date(0),
    updatedAt: row.e_updated_at ?? new Date(0),
  };
}

export class PostgresBookingRepository implements BookingRepository {
  async findById(id: string): Promise<Booking | null> {
    const { rows } = await getPool().query<BookingRow>(
      "SELECT * FROM bookings WHERE id = $1",
      [id],
    );
    const row = rows[0];
    return row ? mapBooking(row) : null;
  }

  async findByUser(userId: string): Promise<BookingWithEvent[]> {
    const { rows } = await getPool().query<BookingJoinRow>(
      `SELECT b.*,
              e.id AS e_id, e.event_code AS e_event_code, e.name AS e_name,
              e.venue AS e_venue, e.category AS e_category,
              e.date_time AS e_date_time, e.ticket_price AS e_ticket_price,
              e.seats_available AS e_seats_available,
              e.created_at AS e_created_at, e.updated_at AS e_updated_at
       FROM bookings b
       LEFT JOIN events e ON e.id = b.event_id
       WHERE b.user_id = $1
       ORDER BY b.booked_at DESC`,
      [userId],
    );
    return rows.map((row) => ({
      ...mapBooking(row),
      event: mapJoinedEvent(row),
    }));
  }

  async createWithSeats(
    input: CreateBookingWithSeatsInput,
  ): Promise<BookingWriteResult> {
    return withTransaction(async (client) => {
      // Atomic conditional decrement: only succeeds when the event exists, has
      // not started and has enough seats. The row lock held by the UPDATE also
      // serializes competing bookings for the same event.
      const decremented = await client.query<EventRow>(
        `UPDATE events
            SET seats_available = seats_available - $2, updated_at = now()
          WHERE id = $1 AND date_time > $3 AND seats_available >= $2
          RETURNING *`,
        [input.eventId, input.tickets, input.now.toISOString()],
      );

      const eventRow = decremented.rows[0];
      if (!eventRow) {
        const existing = await client.query<EventRow>(
          "SELECT * FROM events WHERE id = $1",
          [input.eventId],
        );
        const current = existing.rows[0];
        if (!current) {
          return { ok: false, error: { kind: "event_not_found" } } as const;
        }
        if (new Date(current.date_time).getTime() <= input.now.getTime()) {
          return { ok: false, error: { kind: "event_started" } } as const;
        }
        return {
          ok: false,
          error: {
            kind: "insufficient_seats",
            seatsAvailable: current.seats_available,
          },
        } as const;
      }

      const event = mapEvent(eventRow);
      const totalPrice = roundCurrency(event.ticketPrice * input.tickets);

      const inserted = await client.query<BookingRow>(
        `INSERT INTO bookings (user_id, event_id, tickets, total_price, status)
         VALUES ($1, $2, $3, $4, 'confirmed')
         RETURNING *`,
        [input.userId, input.eventId, input.tickets, totalPrice],
      );
      const bookingRow = inserted.rows[0];
      if (!bookingRow) {
        throw new Error("Failed to create booking");
      }

      return { ok: true, booking: mapBooking(bookingRow), event } as const;
    });
  }

  async cancelOwned(
    bookingId: string,
    userId: string,
    now: Date,
  ): Promise<CancelBookingResult> {
    return withTransaction(async (client) => {
      // Row lock serializes concurrent cancels of the same booking.
      const found = await client.query<BookingRow>(
        "SELECT * FROM bookings WHERE id = $1 FOR UPDATE",
        [bookingId],
      );
      const row = found.rows[0];
      if (!row) {
        return { ok: false, error: { kind: "not_found" } } as const;
      }
      if (row.user_id !== userId) {
        return { ok: false, error: { kind: "forbidden" } } as const;
      }
      if (row.status === "cancelled") {
        return { ok: false, error: { kind: "already_cancelled" } } as const;
      }

      const eventResult = await client.query<EventRow>(
        "SELECT * FROM events WHERE id = $1",
        [row.event_id],
      );
      const eventRow = eventResult.rows[0];
      if (!eventRow) {
        return { ok: false, error: { kind: "event_missing" } } as const;
      }
      if (new Date(eventRow.date_time).getTime() <= now.getTime()) {
        return { ok: false, error: { kind: "event_started" } } as const;
      }

      const cancelled = await client.query<BookingRow>(
        `UPDATE bookings SET status = 'cancelled'
          WHERE id = $1 AND status = 'confirmed'
          RETURNING *`,
        [bookingId],
      );
      const cancelledRow = cancelled.rows[0];
      if (!cancelledRow) {
        return { ok: false, error: { kind: "already_cancelled" } } as const;
      }

      const restored = await client.query<EventRow>(
        `UPDATE events
            SET seats_available = seats_available + $2, updated_at = now()
          WHERE id = $1
          RETURNING *`,
        [row.event_id, row.tickets],
      );
      const restoredRow = restored.rows[0];
      if (!restoredRow) {
        // Event disappeared between the lock read and the update: abort so the
        // booking is not cancelled without releasing seats.
        throw new Error("Failed to restore seats for cancelled booking");
      }

      return {
        ok: true,
        booking: mapBooking(cancelledRow),
        event: mapEvent(restoredRow),
      } as const;
    });
  }

  async existsByEvent(eventId: string): Promise<boolean> {
    const { rows } = await getPool().query(
      "SELECT 1 FROM bookings WHERE event_id = $1 LIMIT 1",
      [eventId],
    );
    return rows.length > 0;
  }
}
