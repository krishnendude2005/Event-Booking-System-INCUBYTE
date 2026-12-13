import { Router, type Request, type RequestHandler } from "express";
import { z } from "zod";
import type { EventService, Actor } from "../services/eventService";
import type { BookingService } from "../services/bookingService";
import type { CreateEventInput, EventSearchFilters, UpdateEventInput } from "../domain/types";
import { requireAuth, requireAdmin } from "../middleware/auth";
import { validateBody, validateQuery } from "../middleware/validate";
import { asyncHandler } from "../utils/asyncHandler";

const emptyToUndefined = (value: unknown): unknown =>
  value === "" || value === undefined || value === null ? undefined : value;

const optionalString = z.preprocess(
  emptyToUndefined,
  z.string().trim().min(1).optional(),
);
const optionalNumber = z.preprocess(
  emptyToUndefined,
  z.coerce.number().nonnegative().optional(),
);
const optionalDate = z.preprocess(emptyToUndefined, z.coerce.date().optional());

const searchSchema = z.object({
  name: optionalString,
  venue: optionalString,
  category: optionalString,
  from: optionalDate,
  to: optionalDate,
  minPrice: optionalNumber,
  maxPrice: optionalNumber,
});

const eventBaseSchema = z.object({
  eventCode: z.string().trim().min(1, "Event code is required.").max(50),
  name: z.string().trim().min(1, "Name is required.").max(200),
  venue: z.string().trim().min(1, "Venue is required.").max(200),
  category: z.string().trim().min(1, "Category is required.").max(50),
  dateTime: z.coerce.date({
    errorMap: () => ({ message: "A valid date and time is required." }),
  }),
  ticketPrice: z.coerce
    .number()
    .nonnegative("Ticket price cannot be negative."),
  seatsAvailable: z.coerce
    .number()
    .int("Seats must be a whole number.")
    .nonnegative("Seats cannot be negative."),
});

const isFuture = (value: Date): boolean => value.getTime() > Date.now();
const futureDateMessage = "Event date and time must be in the future.";

const createEventSchema = eventBaseSchema.refine(
  (data) => isFuture(data.dateTime),
  { message: futureDateMessage, path: ["dateTime"] },
);

// Capacity is managed via add-seats, never overwritten through an update; and
// an event cannot be rescheduled into the past.
const updateEventSchema = eventBaseSchema
  .partial()
  .omit({ seatsAvailable: true })
  .refine(
    (data) => data.dateTime === undefined || isFuture(data.dateTime),
    { message: futureDateMessage, path: ["dateTime"] },
  );

const bookSchema = z.object({
  tickets: z.coerce
    .number()
    .int("Number of tickets must be a whole number.")
    .min(1, "Number of tickets must be at least 1."),
});

const addSeatsSchema = z.object({
  seats: z.coerce
    .number()
    .int("Number of seats must be a whole number.")
    .min(1, "Number of seats must be at least 1."),
});

function actorFrom(req: Request): Actor {
  // requireAuth guarantees req.user is present.
  return { id: req.user!.id, role: req.user!.role };
}

export function createEventRouter(
  eventService: EventService,
  bookingService: BookingService,
  bookLimiter?: RequestHandler,
): Router {
  const router = Router();

  router.get(
    "/",
    asyncHandler(async (_req, res) => {
      const events = await eventService.listUpcoming();
      res.json({ events });
    }),
  );

  router.get(
    "/search",
    validateQuery(searchSchema),
    asyncHandler(async (_req, res) => {
      const filters = res.locals.query as EventSearchFilters;
      const events = await eventService.search(filters);
      res.json({ events });
    }),
  );

  router.get(
    "/:id",
    asyncHandler(async (req, res) => {
      const event = await eventService.getById((req.params.id as string));
      res.json({ event });
    }),
  );

  router.post(
    "/",
    requireAuth,
    requireAdmin,
    validateBody(createEventSchema),
    asyncHandler(async (req, res) => {
      const event = await eventService.create(
        actorFrom(req),
        req.body as CreateEventInput,
      );
      res.status(201).json({ event });
    }),
  );

  router.put(
    "/:id",
    requireAuth,
    requireAdmin,
    validateBody(updateEventSchema),
    asyncHandler(async (req, res) => {
      const event = await eventService.update(
        actorFrom(req),
        (req.params.id as string),
        req.body as UpdateEventInput,
      );
      res.json({ event });
    }),
  );

  router.delete(
    "/:id",
    requireAuth,
    requireAdmin,
    asyncHandler(async (req, res) => {
      await eventService.remove(actorFrom(req), (req.params.id as string));
      res.status(204).send();
    }),
  );

  router.post(
    "/:id/add-seats",
    requireAuth,
    requireAdmin,
    validateBody(addSeatsSchema),
    asyncHandler(async (req, res) => {
      const event = await eventService.addSeats(
        actorFrom(req),
        (req.params.id as string),
        req.body.seats as number,
      );
      res.json({ event });
    }),
  );

  router.post(
    "/:id/book",
    ...(bookLimiter ? [bookLimiter] : []),
    requireAuth,
    validateBody(bookSchema),
    asyncHandler(async (req, res) => {
      const booking = await bookingService.book(
        req.user!.id,
        (req.params.id as string),
        req.body.tickets as number,
      );
      res.status(201).json({ booking });
    }),
  );

  return router;
}
