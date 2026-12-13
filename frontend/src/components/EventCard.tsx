import type { Event } from "../types";
import {
  categoryColor,
  formatCurrency,
  formatDateTime,
  hasStarted,
} from "../utils/format";

interface EventCardProps {
  event: Event;
  onBook: (event: Event) => void;
}

export function EventCard({ event, onBook }: EventCardProps) {
  const started = hasStarted(event.dateTime);
  const soldOut = event.seatsAvailable <= 0;
  const disabled = started || soldOut;

  const buttonLabel = soldOut ? "Sold out" : started ? "Event started" : "Book tickets";

  return (
    <article className="card group flex animate-fade-in flex-col overflow-hidden transition duration-300 hover:-translate-y-1 hover:border-white/20 hover:shadow-2xl hover:shadow-indigo-950/40">
      <div className="relative h-1.5 w-full bg-gradient-to-r from-indigo-500 via-violet-500 to-fuchsia-500" />

      <div className="flex flex-1 flex-col gap-4 p-5">
        <div className="flex items-start justify-between gap-2">
          <span
            className={`inline-flex rounded-full border px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide ${categoryColor(
              event.category,
            )}`}
          >
            {event.category}
          </span>
          <span className="chip font-mono text-[11px]">{event.eventCode}</span>
        </div>

        <div>
          <h3 className="text-lg font-bold leading-tight text-white">
            {event.name}
          </h3>
          <div className="mt-2 space-y-1.5 text-sm text-slate-400">
            <p className="flex items-center gap-2">
              <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4 text-indigo-400">
                <path
                  fillRule="evenodd"
                  d="M9.69 18.933l.003.001C9.89 19.02 10 19 10 19s.11.02.308-.066l.002-.001.006-.003.018-.008a5.741 5.741 0 00.281-.14c.186-.096.446-.24.757-.433.62-.384 1.445-.966 2.274-1.765C15.302 14.988 17 12.493 17 9A7 7 0 103 9c0 3.492 1.698 5.988 3.355 7.584a13.731 13.731 0 002.273 1.765 11.842 11.842 0 00.976.544l.062.029.018.008.006.003zM10 11.25a2.25 2.25 0 100-4.5 2.25 2.25 0 000 4.5z"
                  clipRule="evenodd"
                />
              </svg>
              {event.venue}
            </p>
            <p className="flex items-center gap-2">
              <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4 text-indigo-400">
                <path
                  fillRule="evenodd"
                  d="M5.75 2a.75.75 0 01.75.75V4h7V2.75a.75.75 0 011.5 0V4h.25A2.75 2.75 0 0118 6.75v8.5A2.75 2.75 0 0115.25 18H4.75A2.75 2.75 0 012 15.25v-8.5A2.75 2.75 0 014.75 4H5V2.75A.75.75 0 015.75 2zm-1 5.5c-.69 0-1.25.56-1.25 1.25v6.5c0 .69.56 1.25 1.25 1.25h10.5c.69 0 1.25-.56 1.25-1.25v-6.5c0-.69-.56-1.25-1.25-1.25H4.75z"
                  clipRule="evenodd"
                />
              </svg>
              {formatDateTime(event.dateTime)}
            </p>
          </div>
        </div>

        <div className="mt-auto flex items-end justify-between gap-3 border-t border-white/5 pt-4">
          <div>
            <p className="text-xs uppercase tracking-wide text-slate-500">From</p>
            <p className="text-xl font-extrabold text-white">
              {formatCurrency(event.ticketPrice)}
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs uppercase tracking-wide text-slate-500">Seats left</p>
            <p
              className={`text-sm font-semibold ${
                soldOut ? "text-rose-400" : "text-emerald-300"
              }`}
            >
              {event.seatsAvailable}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onBook(event)}
          disabled={disabled}
          className="btn btn-primary w-full"
        >
          {buttonLabel}
        </button>
      </div>
    </article>
  );
}
