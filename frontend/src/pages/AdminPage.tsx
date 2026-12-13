import { useCallback, useEffect, useState } from "react";
import { api, ApiRequestError } from "../api/client";
import type { Event, EventInput } from "../types";
import { useAuth } from "../context/AuthContext";
import { AdminEventForm } from "../components/AdminEventForm";
import { Alert } from "../components/Alert";
import { formatCurrency, formatDateTime } from "../utils/format";

function AddSeatsControl({
  onAdd,
  disabled,
}: {
  onAdd: (seats: number) => Promise<void>;
  disabled: boolean;
}) {
  const [value, setValue] = useState("10");
  const [adding, setAdding] = useState(false);

  const handleAdd = async () => {
    const seats = Number.parseInt(value, 10);
    if (!Number.isInteger(seats) || seats < 1) return;
    setAdding(true);
    try {
      await onAdd(seats);
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="flex items-center gap-2">
      <input
        type="number"
        min={1}
        className="input !w-20 !py-2 text-center"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        aria-label="Seats to add"
      />
      <button
        type="button"
        onClick={handleAdd}
        className="btn btn-secondary !py-2"
        disabled={adding || disabled}
      >
        {adding ? "Adding..." : "Add seats"}
      </button>
    </div>
  );
}

export function AdminPage() {
  const { token } = useAuth();
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Event | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadEvents = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.listEvents();
      setEvents(data.events);
    } catch (err) {
      setError(
        err instanceof ApiRequestError
          ? err.message
          : "Could not load events. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadEvents();
  }, [loadEvents]);

  const handleSave = async (input: EventInput) => {
    if (!token) throw new Error("You must be logged in as an admin.");
    setSubmitting(true);
    try {
      if (editing) {
        await api.updateEvent(token, editing.id, input);
        setSuccess(`Event "${input.name}" updated.`);
      } else {
        await api.createEvent(token, input);
        setSuccess(`Event "${input.name}" created.`);
      }
      setEditing(null);
      setFormOpen(false);
      await loadEvents();
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (event: Event) => {
    if (!token) return;
    if (!window.confirm(`Delete "${event.name}"? This cannot be undone.`)) return;
    setBusyId(event.id);
    setError(null);
    setSuccess(null);
    try {
      await api.deleteEvent(token, event.id);
      setSuccess(`Event "${event.name}" deleted.`);
      if (editing?.id === event.id) {
        setEditing(null);
        setFormOpen(false);
      }
      await loadEvents();
    } catch (err) {
      setError(
        err instanceof ApiRequestError ? err.message : "Could not delete the event.",
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleAddSeats = async (event: Event, seats: number) => {
    if (!token) return;
    setBusyId(event.id);
    setError(null);
    setSuccess(null);
    try {
      await api.addSeats(token, event.id, seats);
      setSuccess(`Added ${seats} seat(s) to "${event.name}".`);
      await loadEvents();
    } catch (err) {
      setError(
        err instanceof ApiRequestError ? err.message : "Could not add seats.",
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <section className="animate-fade-in">
        <p className="text-sm font-semibold uppercase tracking-widest text-indigo-300">
          Administration
        </p>
        <div className="mt-1 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <h1 className="text-3xl font-extrabold tracking-tight text-white">
            Manage events
          </h1>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            + Add event
          </button>
        </div>
      </section>

      {success && <Alert variant="success">{success}</Alert>}
      {error && <Alert variant="error">{error}</Alert>}

      {formOpen && (
        <AdminEventForm
          key={editing?.id ?? "new"}
          initial={editing}
          onSubmit={handleSave}
          onCancel={() => {
            setFormOpen(false);
            setEditing(null);
          }}
          submitting={submitting}
        />
      )}

      {loading ? (
        <div className="flex flex-col items-center justify-center gap-3 py-20 text-slate-400">
          <span className="h-9 w-9 animate-spin rounded-full border-2 border-white/15 border-t-indigo-400" />
          <span className="text-sm">Loading events...</span>
        </div>
      ) : events.length === 0 ? (
        <div className="card flex flex-col items-center gap-3 p-12 text-center">
          <span className="text-4xl">🗓️</span>
          <h2 className="text-lg font-bold text-white">No upcoming events</h2>
          <p className="max-w-sm text-sm text-slate-400">
            Create your first event to start selling tickets.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {events.map((event) => (
            <article
              key={event.id}
              className="card flex flex-col gap-4 p-4 lg:flex-row lg:items-center lg:justify-between"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="truncate text-base font-bold text-white">
                    {event.name}
                  </h2>
                  <span className="chip font-mono text-[11px]">
                    {event.eventCode}
                  </span>
                </div>
                <p className="mt-1 text-sm text-slate-400">
                  {formatDateTime(event.dateTime)} - {event.venue}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {formatCurrency(event.ticketPrice)} - {event.seatsAvailable} seats
                  left
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <AddSeatsControl
                  onAdd={(seats) => handleAddSeats(event, seats)}
                  disabled={busyId === event.id}
                />
                <button
                  type="button"
                  className="btn btn-secondary !py-2"
                  onClick={() => {
                    setEditing(event);
                    setFormOpen(true);
                  }}
                >
                  Edit
                </button>
                <button
                  type="button"
                  className="btn btn-danger !py-2"
                  onClick={() => handleDelete(event)}
                  disabled={busyId === event.id}
                >
                  Delete
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
