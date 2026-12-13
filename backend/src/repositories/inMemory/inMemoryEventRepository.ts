import type {
  CreateEventInput,
  Event,
  EventSearchFilters,
  UpdateEventInput,
} from "../../domain/types";
import type { EventRepository } from "../eventRepository";
import { generateId } from "../../utils/id";

export class InMemoryEventRepository implements EventRepository {
  private readonly events = new Map<string, Event>();

  async findById(id: string): Promise<Event | null> {
    return this.events.get(id) ?? null;
  }

  async findByCode(eventCode: string): Promise<Event | null> {
    const normalized = eventCode.trim().toUpperCase();
    for (const event of this.events.values()) {
      if (event.eventCode.toUpperCase() === normalized) {
        return event;
      }
    }
    return null;
  }

  async findUpcoming(now: Date): Promise<Event[]> {
    return [...this.events.values()]
      .filter((event) => event.dateTime.getTime() >= now.getTime())
      .sort((a, b) => a.dateTime.getTime() - b.dateTime.getTime());
  }

  async search(filters: EventSearchFilters, now: Date): Promise<Event[]> {
    const upcoming = await this.findUpcoming(now);
    return upcoming.filter((event) => matches(event, filters));
  }

  async create(input: CreateEventInput): Promise<Event> {
    const timestamp = new Date();
    const event: Event = {
      id: generateId(),
      eventCode: input.eventCode.trim().toUpperCase(),
      name: input.name,
      venue: input.venue,
      category: input.category,
      dateTime: input.dateTime,
      ticketPrice: input.ticketPrice,
      seatsAvailable: input.seatsAvailable,
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    this.events.set(event.id, event);
    return event;
  }

  async update(id: string, input: UpdateEventInput): Promise<Event | null> {
    const existing = this.events.get(id);
    if (!existing) {
      return null;
    }
    const updated: Event = {
      ...existing,
      ...input,
      eventCode: input.eventCode
        ? input.eventCode.trim().toUpperCase()
        : existing.eventCode,
      updatedAt: new Date(),
    };
    this.events.set(id, updated);
    return updated;
  }

  async delete(id: string): Promise<boolean> {
    return this.events.delete(id);
  }

  async decrementSeats(id: string, count: number): Promise<Event | null> {
    const existing = this.events.get(id);
    if (!existing || existing.seatsAvailable < count) {
      return null;
    }
    const updated: Event = {
      ...existing,
      seatsAvailable: existing.seatsAvailable - count,
      updatedAt: new Date(),
    };
    this.events.set(id, updated);
    return updated;
  }

  async incrementSeats(id: string, count: number): Promise<Event | null> {
    const existing = this.events.get(id);
    if (!existing) {
      return null;
    }
    const updated: Event = {
      ...existing,
      seatsAvailable: existing.seatsAvailable + count,
      updatedAt: new Date(),
    };
    this.events.set(id, updated);
    return updated;
  }
}

function matches(event: Event, filters: EventSearchFilters): boolean {
  if (filters.name && !event.name.toLowerCase().includes(filters.name.toLowerCase())) {
    return false;
  }
  if (
    filters.venue &&
    !event.venue.toLowerCase().includes(filters.venue.toLowerCase())
  ) {
    return false;
  }
  if (
    filters.category &&
    event.category.toLowerCase() !== filters.category.toLowerCase()
  ) {
    return false;
  }
  if (filters.from && event.dateTime.getTime() < filters.from.getTime()) {
    return false;
  }
  if (filters.to && event.dateTime.getTime() > filters.to.getTime()) {
    return false;
  }
  if (filters.minPrice !== undefined && event.ticketPrice < filters.minPrice) {
    return false;
  }
  if (filters.maxPrice !== undefined && event.ticketPrice > filters.maxPrice) {
    return false;
  }
  return true;
}
