import { Router } from "express";
import type { BookingService } from "../services/bookingService";
import { requireAuth } from "../middleware/auth";
import { asyncHandler } from "../utils/asyncHandler";

export function createBookingRouter(bookingService: BookingService): Router {
  const router = Router();

  router.get(
    "/me",
    requireAuth,
    asyncHandler(async (req, res) => {
      const bookings = await bookingService.listMine(req.user!.id);
      res.json({ bookings });
    }),
  );

  router.post(
    "/:id/cancel",
    requireAuth,
    asyncHandler(async (req, res) => {
      const booking = await bookingService.cancel(req.user!.id, (req.params.id as string));
      res.json({ booking });
    }),
  );

  return router;
}
