import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, ApiRequestError } from "../api/client";
import type { Booking } from "../types";
import { useAuth } from "../context/AuthContext";
import { Alert } from "../components/Alert";
import {
  categoryColor,
  formatCurrency,
  formatDate,
  formatDateTime,
  hasStarted,
} from "../utils/format";

export function MyBookingsPage() {
  const { token } = useAuth();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const loadBookings = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const data = await api.myBookings(token);
      setBookings(data.bookings);
    } catch (err) {
      setError(
        err instanceof ApiRequestError
          ? err.message
          : "Could not load your bookings. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  const handleCancel = async (booking: Booking) => {
    if (!token) return;
    setCancellingId(booking.id);
    setError(null);
    setSuccess(null);
    try {
      await api.cancelBooking(token, booking.id);
      setSuccess(
        `Booking for ${booking.event?.name ?? "the event"} has been cancelled.`,
      );
      await loadBookings();
    } catch (err) {
      setError(
        err instanceof ApiRequestError
          ? err.message
          : "Could not cancel the booking. Please try again.",
      );
    } finally {
      setCancellingId(null);
    }
  };

  const confirmedCount = bookings.filter((b) => b.status === "confirmed").length;

  return (
    <div className="space-y-6">
      <section className="animate-fade-in">
        <p className="text-sm font-semibold uppercase tracking-widest text-indigo-300">
          Your reservations
        </p>
        <div className="mt-1 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <h1 className="text-3xl font-extrabold tracking-tight text-white">
            My Bookings
          </h1>
          <p className="text-sm text-slate-400">
            {confirmedCount} active booking{confirmedCount === 1 ? "" : "s"} -{" "}
            {bookings.length} total
          </p>
        </div>
      </section>

      {success && <Alert variant="success">{success}</Alert>}
      {error && <Alert variant="error">{error}</Alert>}

      {loading ? (
        <div className="flex flex-col items-center justify-center gap-3 py-20 text-slate-400">
          <span className="h-9 w-9 animate-spin rounded-full border-2 border-white/15 border-t-indigo-400" />
          <span className="text-sm">Loading your bookings...</span>
        </div>
      ) : bookings.length === 0 ? (
        <div className="card flex flex-col items-center gap-4 p-12 text-center">
          <span className="text-4xl">📭</span>
          <h2 className="text-lg font-bold text-white">No bookings yet</h2>
          <p className="max-w-sm text-sm text-slate-400">
            When you book tickets, they will show up here so you can manage them.
          </p>
          <Link to="/" className="btn btn-primary">
            Browse events
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {bookings.map((booking) => {
            const event = booking.event;
            const cancellable =
              booking.status === "confirmed" &&
              Boolean(event) &&
              !hasStarted(event!.dateTime);
            const isCancelled = booking.status === "cancelled";

            return (
              <article key={booking.id} className="card animate-fade-in p-5">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="truncate text-lg font-bold text-white">
                        {event?.name ?? "Event unavailable"}
                      </h2>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${
                          isCancelled
                            ? "bg-rose-500/15 text-rose-300"
                            : "bg-emerald-500/15 text-emerald-300"
                        }`}
                      >
                        {booking.status}
                      </span>
                      {event && (
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${categoryColor(
                            event.category,
                          )}`}
                        >
                          {event.category}
                        </span>
                      )}
                    </div>

                    <div className="mt-2 space-y-1 text-sm text-slate-400">
                      {event ? (
                        <>
                          <p>{formatDateTime(event.dateTime)}</p>
                          <p>{event.venue}</p>
                        </>
                      ) : (
                        <p>This event is no longer available.</p>
                      )}
                      <p className="text-slate-500">
                        Booked on {formatDate(booking.bookedAt)}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-6 sm:flex-col sm:items-end sm:gap-2">
                    <div className="text-right">
                      <p className="text-xs uppercase tracking-wide text-slate-500">
                        {booking.tickets} ticket{booking.tickets > 1 ? "s" : ""}
                      </p>
                      <p className="text-xl font-extrabold text-white">
                        {formatCurrency(booking.totalPrice)}
                      </p>
                    </div>

                    {cancellable ? (
                      <button
                        type="button"
                        onClick={() => handleCancel(booking)}
                        disabled={cancellingId === booking.id}
                        className="btn btn-danger !py-2"
                      >
                        {cancellingId === booking.id ? "Cancelling..." : "Cancel"}
                      </button>
                    ) : (
                      <span className="text-xs text-slate-500">
                        {isCancelled
                          ? "Cancelled"
                          : "Cannot be cancelled"}
                      </span>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
