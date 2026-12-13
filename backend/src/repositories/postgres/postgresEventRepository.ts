import type {
  CreateEventInput,
  Event,
  EventSearchFilters,
  UpdateEventInput,
} from "../../domain/types";
import type { EventRepository } from "../eventRepository";
import { getPool } from "../../db/pool";

export interface EventRow {
  id: string;
  event_code: string;
  name: string;
  venue: string;
  category: string;
  date_time: Date;
  ticket_price: string;
  seats_available: number;
  created_at: Date;
  updated_at: Date;
}

export function mapEvent(row: EventRow): Event {
  return {
    id: row.id,
    eventCode: row.event_code,
    name: row.name,
    venue: row.venue,
    category: row.category,
    dateTime: row.date_time,
    ticketPrice: Number(row.ticket_price),
    seatsAvailable: row.seats_available,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class PostgresEventRepository implements EventRepository {
  async findById(id: string): Promise<Event | null> {
    const { rows } = await getPool().query<EventRow>(
      "SELECT * FROM events WHERE id = $1",
      [id],
    );
    const row = rows[0];
    return row ? mapEvent(row) : null;
  }

  async findByCode(eventCode: string): Promise<Event | null> {
    const { rows } = await getPool().query<EventRow>(
      "SELECT * FROM events WHERE upper(event_code) = upper($1)",
      [eventCode],
    );
    const row = rows[0];
    return row ? mapEvent(row) : null;
  }

  async findUpcoming(now: Date): Promise<Event[]> {
    const { rows } = await getPool().query<EventRow>(
      "SELECT * FROM events WHERE date_time >= $1 ORDER BY date_time ASC",
      [now.toISOString()],
    );
    return rows.map(mapEvent);
  }

  async search(filters: EventSearchFilters, now: Date): Promise<Event[]> {
    const conditions: string[] = ["date_time >= $1"];
    const values: unknown[] = [now.toISOString()];

    if (filters.name) {
      values.push(`%${filters.name}%`);
      conditions.push(`name ILIKE $${values.length}`);
    }
    if (filters.venue) {
      values.push(`%${filters.venue}%`);
      conditions.push(`venue ILIKE $${values.length}`);
    }
    if (filters.category) {
      values.push(filters.category);
      conditions.push(`lower(category) = lower($${values.length})`);
    }
    if (filters.from) {
      values.push(filters.from.toISOString());
      conditions.push(`date_time >= $${values.length}`);
    }
    if (filters.to) {
      values.push(filters.to.toISOString());
      conditions.push(`date_time <= $${values.length}`);
    }
    if (filters.minPrice !== undefined) {
      values.push(filters.minPrice);
      conditions.push(`ticket_price >= $${values.length}`);
    }
    if (filters.maxPrice !== undefined) {
      values.push(filters.maxPrice);
      conditions.push(`ticket_price <= $${values.length}`);
    }

    const { rows } = await getPool().query<EventRow>(
      `SELECT * FROM events WHERE ${conditions.join(" AND ")} ORDER BY date_time ASC`,
      values,
    );
    return rows.map(mapEvent);
  }

  async create(input: CreateEventInput): Promise<Event> {
    const { rows } = await getPool().query<EventRow>(
      `INSERT INTO events
         (event_code, name, venue, category, date_time, ticket_price, seats_available)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [
        input.eventCode.trim().toUpperCase(),
        input.name,
        input.venue,
        input.category,
        input.dateTime.toISOString(),
        input.ticketPrice,
        input.seatsAvailable,
      ],
    );
    const row = rows[0];
    if (!row) {
      throw new Error("Failed to create event");
    }
    return mapEvent(row);
  }

  async update(id: string, input: UpdateEventInput): Promise<Event | null> {
    const columns: string[] = [];
    const values: unknown[] = [];

    const assign = (column: string, value: unknown) => {
      values.push(value);
      columns.push(`${column} = $${values.length}`);
    };

    if (input.eventCode !== undefined) {
      assign("event_code", input.eventCode.trim().toUpperCase());
    }
    if (input.name !== undefined) assign("name", input.name);
    if (input.venue !== undefined) assign("venue", input.venue);
    if (input.category !== undefined) assign("category", input.category);
    if (input.dateTime !== undefined) {
      assign("date_time", input.dateTime.toISOString());
    }
    if (input.ticketPrice !== undefined) assign("ticket_price", input.ticketPrice);
    if (input.seatsAvailable !== undefined) {
      assign("seats_available", input.seatsAvailable);
    }

    columns.push("updated_at = now()");
    values.push(id);

    const { rows } = await getPool().query<EventRow>(
      `UPDATE events SET ${columns.join(", ")}
       WHERE id = $${values.length}
       RETURNING *`,
      values,
    );
    const row = rows[0];
    return row ? mapEvent(row) : null;
  }

  async delete(id: string): Promise<boolean> {
    const result = await getPool().query("DELETE FROM events WHERE id = $1", [id]);
    return (result.rowCount ?? 0) > 0;
  }

  async decrementSeats(id: string, count: number): Promise<Event | null> {
    const { rows } = await getPool().query<EventRow>(
      `UPDATE events
         SET seats_available = seats_available - $2, updated_at = now()
       WHERE id = $1 AND seats_available >= $2
       RETURNING *`,
      [id, count],
    );
    const row = rows[0];
    return row ? mapEvent(row) : null;
  }

  async incrementSeats(id: string, count: number): Promise<Event | null> {
    const { rows } = await getPool().query<EventRow>(
      `UPDATE events
         SET seats_available = seats_available + $2, updated_at = now()
       WHERE id = $1
       RETURNING *`,
      [id, count],
    );
    const row = rows[0];
    return row ? mapEvent(row) : null;
  }
}
