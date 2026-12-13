import { useState, type FormEvent } from "react";
import type { Event } from "../types";
import { api, ApiRequestError } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { Alert } from "./Alert";
import { formatCurrency, formatDateTime } from "../utils/format";

interface BookingModalProps {
  event: Event;
  onClose: () => void;
  onBooked: (message: string) => void;
}

export function BookingModal({ event, onClose, onBooked }: BookingModalProps) {
  const { token } = useAuth();
  const [tickets, setTickets] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const maxTickets = event.seatsAvailable;
  const total = event.ticketPrice * (Number.isFinite(tickets) ? tickets : 0);

  const handleTicketsChange = (value: string) => {
    const parsed = Number.parseInt(value, 10);
    if (Number.isNaN(parsed)) {
      setTickets(1);
      return;
    }
    setTickets(Math.min(Math.max(parsed, 1), Math.max(maxTickets, 1)));
  };

  const handleSubmit = async (submitEvent: FormEvent) => {
    submitEvent.preventDefault();
    if (!token) {
      setError("Please log in to book tickets.");
      return;
    }
    if (!Number.isInteger(tickets) || tickets < 1 || tickets > maxTickets) {
      setError(`Choose between 1 and ${maxTickets} tickets.`);
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await api.book(token, event.id, tickets);
      onBooked(
        `Booked ${tickets} ticket${tickets > 1 ? "s" : ""} for ${event.name}.`,
      );
    } catch (err) {
      setError(
        err instanceof ApiRequestError
          ? err.message
          : "Could not complete the booking. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="card w-full max-w-md animate-fade-in p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-white">Book tickets</h2>
            <p className="mt-1 text-sm text-slate-400">{event.name}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
            aria-label="Close"
          >
            <svg viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5">
              <path d="M6.28 5.22a.75.75 0 00-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 101.06 1.06L10 11.06l3.72 3.72a.75.75 0 101.06-1.06L11.06 10l3.72-3.72a.75.75 0 00-1.06-1.06L10 8.94 6.28 5.22z" />
            </svg>
          </button>
        </div>

        <div className="mb-4 space-y-1 rounded-xl border border-white/10 bg-slate-900/40 p-3 text-sm text-slate-300">
          <p>{formatDateTime(event.dateTime)}</p>
          <p className="text-slate-400">{event.venue}</p>
          <p className="text-slate-400">
            {event.seatsAvailable} seat(s) available -{" "}
            {formatCurrency(event.ticketPrice)} each
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="tickets" className="label">
              Number of tickets
            </label>
            <input
              id="tickets"
              type="number"
              min={1}
              max={maxTickets}
              value={tickets}
              onChange={(e) => handleTicketsChange(e.target.value)}
              className="input"
            />
          </div>

          <div className="flex items-center justify-between rounded-xl bg-indigo-500/10 px-4 py-3">
            <span className="text-sm font-medium text-slate-300">Total price</span>
            <span className="text-lg font-extrabold text-white">
              {formatCurrency(total)}
            </span>
          </div>

          {error && <Alert variant="error">{error}</Alert>}

          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="btn btn-secondary flex-1"
              disabled={submitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary flex-1"
              disabled={submitting}
            >
              {submitting ? "Booking..." : "Confirm booking"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
