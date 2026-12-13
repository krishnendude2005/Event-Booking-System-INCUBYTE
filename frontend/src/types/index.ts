export type Role = "user" | "admin";
export type BookingStatus = "confirmed" | "cancelled";

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export interface Event {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  ticketPrice: number;
  seatsAvailable: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface Booking {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  totalPrice: number;
  status: BookingStatus;
  bookedAt: string;
  event?: Event | null;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface EventInput {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  ticketPrice: number;
  seatsAvailable: number;
}

export interface SearchFilters {
  name?: string;
  venue?: string;
  category?: string;
  from?: string;
  to?: string;
  minPrice?: number;
  maxPrice?: number;
}
