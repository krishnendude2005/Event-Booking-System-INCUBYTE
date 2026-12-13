import { useState, type FormEvent } from "react";
import type { Event, EventInput } from "../types";
import { Alert } from "./Alert";
import { toDateTimeLocal } from "../utils/format";

interface AdminEventFormProps {
  initial?: Event | null;
  onSubmit: (input: EventInput) => Promise<void>;
  onCancel?: () => void;
  submitting: boolean;
}

const categories = ["concert", "conference", "sports", "theatre"];

export function AdminEventForm({
  initial,
  onSubmit,
  onCancel,
  submitting,
}: AdminEventFormProps) {
  const [eventCode, setEventCode] = useState(initial?.eventCode ?? "");
  const [name, setName] = useState(initial?.name ?? "");
  const [venue, setVenue] = useState(initial?.venue ?? "");
  const [category, setCategory] = useState(initial?.category ?? "concert");
  const [dateTime, setDateTime] = useState(
    initial ? toDateTimeLocal(initial.dateTime) : "",
  );
  const [ticketPrice, setTicketPrice] = useState(
    initial ? String(initial.ticketPrice) : "0",
  );
  const [seatsAvailable, setSeatsAvailable] = useState(
    initial ? String(initial.seatsAvailable) : "100",
  );
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    const price = Number(ticketPrice);
    const seats = Number(seatsAvailable);
    const parsedDate = new Date(dateTime);

    if (!eventCode.trim() || !name.trim() || !venue.trim()) {
      setError("Event code, name and venue are required.");
      return;
    }
    if (Number.isNaN(parsedDate.getTime())) {
      setError("Please choose a valid date and time.");
      return;
    }
    if (!Number.isFinite(price) || price < 0) {
      setError("Ticket price must be a non-negative number.");
      return;
    }
    if (!Number.isInteger(seats) || seats < 0) {
      setError("Seats available must be a whole number of 0 or more.");
      return;
    }

    try {
      await onSubmit({
        eventCode: eventCode.trim(),
        name: name.trim(),
        venue: venue.trim(),
        category,
        dateTime: parsedDate.toISOString(),
        ticketPrice: price,
        seatsAvailable: seats,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the event.");
    }
  };

  return (
    <form onSubmit={handleSubmit} className="card space-y-4 p-5">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold text-white">
          {initial ? `Edit event ${initial.eventCode}` : "Add new event"}
        </h2>
        {onCancel && (
          <button type="button" onClick={onCancel} className="btn btn-ghost !py-2">
            Close
          </button>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="event-code">
            Event code
          </label>
          <input
            id="event-code"
            className="input"
            placeholder="e.g. CONCERT-2026"
            value={eventCode}
            onChange={(e) => setEventCode(e.target.value)}
          />
        </div>

        <div>
          <label className="label" htmlFor="event-name">
            Name
          </label>
          <input
            id="event-name"
            className="input"
            placeholder="Event name"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>

        <div>
          <label className="label" htmlFor="event-venue">
            Venue
          </label>
          <input
            id="event-venue"
            className="input"
            placeholder="Venue"
            value={venue}
            onChange={(e) => setVenue(e.target.value)}
          />
        </div>

        <div>
          <label className="label" htmlFor="event-category">
            Category
          </label>
          <select
            id="event-category"
            className="input"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            {categories.map((option) => (
              <option key={option} value={option}>
                {option.charAt(0).toUpperCase() + option.slice(1)}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="label" htmlFor="event-datetime">
            Date &amp; time
          </label>
          <input
            id="event-datetime"
            type="datetime-local"
            className="input"
            value={dateTime}
            onChange={(e) => setDateTime(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="event-price">
              Ticket price
            </label>
            <input
              id="event-price"
              type="number"
              min={0}
              step="0.01"
              className="input"
              value={ticketPrice}
              onChange={(e) => setTicketPrice(e.target.value)}
            />
          </div>
          <div>
            <label className="label" htmlFor="event-seats">
              Seats
            </label>
            <input
              id="event-seats"
              type="number"
              min={0}
              step={1}
              className="input"
              value={seatsAvailable}
              onChange={(e) => setSeatsAvailable(e.target.value)}
            />
          </div>
        </div>
      </div>

      {error && <Alert variant="error">{error}</Alert>}

      <div className="flex gap-2">
        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting
            ? "Saving..."
            : initial
              ? "Save changes"
              : "Create event"}
        </button>
      </div>
    </form>
  );
}
