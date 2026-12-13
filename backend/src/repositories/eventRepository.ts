import type {
  CreateEventInput,
  Event,
  EventSearchFilters,
  UpdateEventInput,
} from "../domain/types";

export interface EventRepository {
  findById(id: string): Promise<Event | null>;
  findByCode(eventCode: string): Promise<Event | null>;
  /** All events whose dateTime is >= now, ordered by dateTime ascending. */
  findUpcoming(now: Date): Promise<Event[]>;
  /** Filtered upcoming events (dateTime >= now). */
  search(filters: EventSearchFilters, now: Date): Promise<Event[]>;
  create(input: CreateEventInput): Promise<Event>;
  update(id: string, input: UpdateEventInput): Promise<Event | null>;
  delete(id: string): Promise<boolean>;
  /**
   * Atomically subtract `count` seats only if enough are available.
   * Returns the updated event, or null when the event is missing OR there
   * are not enough seats left (seats must remain unchanged in that case).
   */
  decrementSeats(id: string, count: number): Promise<Event | null>;
  /** Atomically add `count` seats. Returns updated event or null. */
  incrementSeats(id: string, count: number): Promise<Event | null>;
}
