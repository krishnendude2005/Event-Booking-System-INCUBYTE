import { useState, type FormEvent } from "react";
import type { SearchFilters } from "../types";

interface SearchFiltersProps {
  onSearch: (filters: SearchFilters) => void;
  onReset: () => void;
  loading?: boolean;
}

const emptyState = {
  name: "",
  venue: "",
  category: "",
  from: "",
  to: "",
  minPrice: "",
  maxPrice: "",
};

type FilterState = typeof emptyState;

const categories = [
  { value: "", label: "All categories" },
  { value: "concert", label: "Concert" },
  { value: "conference", label: "Conference" },
  { value: "sports", label: "Sports" },
  { value: "theatre", label: "Theatre" },
];

function toBoundaryIso(date: string, endOfDay: boolean): string | undefined {
  if (!date) return undefined;
  const iso = `${date}T${endOfDay ? "23:59:59" : "00:00:00"}`;
  const parsed = new Date(iso);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed.toISOString();
}

export function SearchFilters({ onSearch, onReset, loading }: SearchFiltersProps) {
  const [state, setState] = useState<FilterState>(emptyState);

  const update = (key: keyof FilterState) => (
    value: string,
  ) => setState((prev) => ({ ...prev, [key]: value }));

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const filters: SearchFilters = {};
    if (state.name.trim()) filters.name = state.name.trim();
    if (state.venue.trim()) filters.venue = state.venue.trim();
    if (state.category) filters.category = state.category;
    const from = toBoundaryIso(state.from, false);
    const to = toBoundaryIso(state.to, true);
    if (from) filters.from = from;
    if (to) filters.to = to;
    if (state.minPrice !== "") filters.minPrice = Number(state.minPrice);
    if (state.maxPrice !== "") filters.maxPrice = Number(state.maxPrice);
    onSearch(filters);
  };

  const handleReset = () => {
    setState(emptyState);
    onReset();
  };

  return (
    <form onSubmit={handleSubmit} className="card p-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <label className="label" htmlFor="filter-name">
            Event name
          </label>
          <input
            id="filter-name"
            className="input"
            placeholder="e.g. Jazz Night"
            value={state.name}
            onChange={(e) => update("name")(e.target.value)}
          />
        </div>

        <div>
          <label className="label" htmlFor="filter-venue">
            Venue
          </label>
          <input
            id="filter-venue"
            className="input"
            placeholder="e.g. Grand Arena"
            value={state.venue}
            onChange={(e) => update("venue")(e.target.value)}
          />
        </div>

        <div>
          <label className="label" htmlFor="filter-category">
            Category
          </label>
          <select
            id="filter-category"
            className="input"
            value={state.category}
            onChange={(e) => update("category")(e.target.value)}
          >
            {categories.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="label" htmlFor="filter-from">
            From date
          </label>
          <input
            id="filter-from"
            type="date"
            className="input"
            value={state.from}
            onChange={(e) => update("from")(e.target.value)}
          />
        </div>

        <div>
          <label className="label" htmlFor="filter-to">
            To date
          </label>
          <input
            id="filter-to"
            type="date"
            className="input"
            value={state.to}
            onChange={(e) => update("to")(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="filter-min">
              Min price
            </label>
            <input
              id="filter-min"
              type="number"
              min={0}
              className="input"
              placeholder="0"
              value={state.minPrice}
              onChange={(e) => update("minPrice")(e.target.value)}
            />
          </div>
          <div>
            <label className="label" htmlFor="filter-max">
              Max price
            </label>
            <input
              id="filter-max"
              type="number"
              min={0}
              className="input"
              placeholder="Any"
              value={state.maxPrice}
              onChange={(e) => update("maxPrice")(e.target.value)}
            />
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <button type="submit" className="btn btn-primary" disabled={loading}>
          {loading ? "Searching..." : "Search events"}
        </button>
        <button
          type="button"
          onClick={handleReset}
          className="btn btn-secondary"
          disabled={loading}
        >
          Reset
        </button>
      </div>
    </form>
  );
}
