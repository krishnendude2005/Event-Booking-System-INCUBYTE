import { Router } from "express";
import { z } from "zod";
import type { AuthService } from "../services/authService";
import { validateBody } from "../middleware/validate";
import { asyncHandler } from "../utils/asyncHandler";

const registerSchema = z.object({
  name: z.string().trim().min(1, "Name is required.").max(120),
  email: z.string().trim().email("A valid email is required."),
  password: z.string().min(6, "Password must be at least 6 characters long."),
});

const loginSchema = z.object({
  email: z.string().trim().email("A valid email is required."),
  password: z.string().min(1, "Password is required."),
});

export function createAuthRouter(authService: AuthService): Router {
  const router = Router();

  router.post(
    "/register",
    validateBody(registerSchema),
    asyncHandler(async (req, res) => {
      const result = await authService.register(req.body);
      res.status(201).json(result);
    }),
  );

  router.post(
    "/login",
    validateBody(loginSchema),
    asyncHandler(async (req, res) => {
      const result = await authService.login(req.body);
      res.status(200).json(result);
    }),
  );

  return router;
}
