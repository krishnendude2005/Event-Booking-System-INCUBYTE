import type {
  AuthResponse,
  Booking,
  Event,
  EventInput,
  SearchFilters,
} from "../types";

const API_BASE = (import.meta.env.VITE_API_URL ?? "http://localhost:4000/api").replace(
  /\/$/,
  "",
);

export class ApiRequestError extends Error {
  readonly status: number;
  readonly details?: Record<string, string>;

  constructor(message: string, status: number, details?: Record<string, string>) {
    super(message);
    this.name = "ApiRequestError";
    this.status = status;
    this.details = details;
  }
}

interface RequestOptions {
  method?: string;
  body?: unknown;
  token?: string | null;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method: options.method ?? "GET",
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new ApiRequestError(
      "Could not reach the server. Is the backend running?",
      0,
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const data = (await response.json().catch(() => ({}))) as {
    error?: { message?: string; details?: Record<string, string> };
  };

  if (!response.ok) {
    throw new ApiRequestError(
      data?.error?.message ?? "Something went wrong. Please try again.",
      response.status,
      data?.error?.details,
    );
  }

  return data as T;
}

function buildQuery(filters: SearchFilters): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value === undefined || value === null || value === "") continue;
    params.set(key, String(value));
  }
  const query = params.toString();
  return query ? `?${query}` : "";
}

export const api = {
  register(payload: {
    name: string;
    email: string;
    password: string;
  }): Promise<AuthResponse> {
    return request<AuthResponse>("/auth/register", {
      method: "POST",
      body: payload,
    });
  },

  login(payload: { email: string; password: string }): Promise<AuthResponse> {
    return request<AuthResponse>("/auth/login", {
      method: "POST",
      body: payload,
    });
  },

  listEvents(): Promise<{ events: Event[] }> {
    return request<{ events: Event[] }>("/events");
  },

  searchEvents(filters: SearchFilters): Promise<{ events: Event[] }> {
    return request<{ events: Event[] }>(`/events/search${buildQuery(filters)}`);
  },

  createEvent(token: string, payload: EventInput): Promise<{ event: Event }> {
    return request<{ event: Event }>("/events", {
      method: "POST",
      token,
      body: payload,
    });
  },

  updateEvent(
    token: string,
    id: string,
    payload: Partial<EventInput>,
  ): Promise<{ event: Event }> {
    return request<{ event: Event }>(`/events/${id}`, {
      method: "PUT",
      token,
      body: payload,
    });
  },

  deleteEvent(token: string, id: string): Promise<void> {
    return request<void>(`/events/${id}`, { method: "DELETE", token });
  },

  addSeats(token: string, id: string, seats: number): Promise<{ event: Event }> {
    return request<{ event: Event }>(`/events/${id}/add-seats`, {
      method: "POST",
      token,
      body: { seats },
    });
  },

  book(token: string, id: string, tickets: number): Promise<{ booking: Booking }> {
    return request<{ booking: Booking }>(`/events/${id}/book`, {
      method: "POST",
      token,
      body: { tickets },
    });
  },

  myBookings(token: string): Promise<{ bookings: Booking[] }> {
    return request<{ bookings: Booking[] }>("/bookings/me", { token });
  },

  cancelBooking(token: string, id: string): Promise<{ booking: Booking }> {
    return request<{ booking: Booking }>(`/bookings/${id}/cancel`, {
      method: "POST",
      token,
    });
  },
};
