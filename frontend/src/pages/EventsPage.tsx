import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, ApiRequestError } from "../api/client";
import type { Event, SearchFilters } from "../types";
import { useAuth } from "../context/AuthContext";
import { EventCard } from "../components/EventCard";
import { BookingModal } from "../components/BookingModal";
import { SearchFilters as SearchFiltersPanel } from "../components/SearchFilters";
import { Alert } from "../components/Alert";

function Spinner({ label }: { label: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-20 text-slate-400">
      <span className="h-9 w-9 animate-spin rounded-full border-2 border-white/15 border-t-indigo-400" />
      <span className="text-sm">{label}</span>
    </div>
  );
}

export function EventsPage() {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [lastFilters, setLastFilters] = useState<SearchFilters | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null);

  const loadEvents = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.listEvents();
      setEvents(data.events);
      setLastFilters(null);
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

  const runSearch = useCallback(async (filters: SearchFilters) => {
    setSearching(true);
    setError(null);
    try {
      const data = await api.searchEvents(filters);
      setEvents(data.events);
      setLastFilters(filters);
    } catch (err) {
      setError(
        err instanceof ApiRequestError
          ? err.message
          : "Could not search events. Please try again.",
      );
    } finally {
      setSearching(false);
    }
  }, []);

  const handleBook = (event: Event) => {
    if (!isAuthenticated) {
      navigate("/login", { state: { from: "/" } });
      return;
    }
    setSelectedEvent(event);
  };

  const handleBooked = async (message: string) => {
    setSelectedEvent(null);
    setSuccess(message);
    if (lastFilters) {
      await runSearch(lastFilters);
    } else {
      await loadEvents();
    }
  };

  const busy = loading || searching;

  return (
    <div className="space-y-6">
      <section className="animate-fade-in">
        <p className="text-sm font-semibold uppercase tracking-widest text-indigo-300">
          Live events near you
        </p>
        <div className="mt-1 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            Discover your next great event
          </h1>
          <p className="max-w-sm text-sm text-slate-400">
            Concerts, conferences, sports and theatre - find the moment and
            book your seats in seconds.
          </p>
        </div>
      </section>

      {success && (
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1">
            <Alert variant="success">{success}</Alert>
          </div>
          <button
            type="button"
            onClick={() => setSuccess(null)}
            className="btn btn-ghost !px-3 !py-2"
            aria-label="Dismiss"
          >
            Dismiss
          </button>
        </div>
      )}

      <SearchFiltersPanel
        onSearch={runSearch}
        onReset={loadEvents}
        loading={busy}
      />

      {error && <Alert variant="error">{error}</Alert>}

      {loading ? (
        <Spinner label="Loading events..." />
      ) : events.length === 0 ? (
        <div className="card flex flex-col items-center gap-3 p-12 text-center">
          <span className="text-4xl">🎟️</span>
          <h2 className="text-lg font-bold text-white">No events found</h2>
          <p className="max-w-sm text-sm text-slate-400">
            Try adjusting your search filters, or check back soon for new events.
          </p>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {events.map((event) => (
            <EventCard key={event.id} event={event} onBook={handleBook} />
          ))}
        </div>
      )}

      {selectedEvent && (
        <BookingModal
          event={selectedEvent}
          onClose={() => setSelectedEvent(null)}
          onBooked={handleBooked}
        />
      )}
    </div>
  );
}
