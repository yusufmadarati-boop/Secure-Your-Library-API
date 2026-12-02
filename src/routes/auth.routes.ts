import { Router } from "express";
import { authController } from "../controllers/auth.controller.js";
import { authenticate } from "../middlewares/auth.middleware.js";
import { validate } from "../middlewares/validate.middleware.js";
import {
  LoginSchema,
  RefreshTokenSchema,
  RegisterSchema,
} from "../schemas/auth.schema.js";

const router = Router();

// 1. POST /api/auth/register - Register a new user
router.post("/register", validate(RegisterSchema, "body"), authController.register);

// 2. POST /api/auth/login - Login and obtain access + refresh tokens
router.post("/login", validate(LoginSchema, "body"), authController.login);

// 3. POST /api/auth/refresh - Refresh access & refresh tokens
router.post("/refresh", validate(RefreshTokenSchema, "body"), authController.refresh);

// 4. POST /api/auth/logout - Revoke refresh token
router.post("/logout", validate(RefreshTokenSchema, "body"), authController.logout);

// 5. GET /api/auth/me - Get current authenticated user profile
router.get("/me", authenticate, authController.me);

export default router;
