import { Request, Response, NextFunction } from "express";
import { verifyAccessToken } from "../lib/jwt.js";
import { AppError } from "./validate.middleware.js";
import type { UserRole } from "../models/user.model.js";

declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        email: string;
        role: UserRole;
      };
    }
  }
}

/**
 * Authentication Middleware
 * Verifies the Bearer JWT access token in the Authorization header
 */
export const authenticate = (req: Request, _res: Response, next: NextFunction): void => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      throw new AppError(
        "Authentication required. Please provide a valid Bearer token in the Authorization header",
        401
      );
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new AppError("Authentication required. Access token is missing", 401);
    }

    const payload = verifyAccessToken(token);

    req.user = {
      id: payload.userId,
      email: payload.email,
      role: payload.role,
    };

    next();
  } catch (error) {
    next(error);
  }
};

/**
 * Role-Based Authorization Middleware Factory
 * Restricts endpoint access to users whose role matches one of allowedRoles
 */
export const authorize = (...allowedRoles: UserRole[]) => {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError("Authentication required", 401));
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      next(
        new AppError(
          `Forbidden: Insufficient permissions. Required role: ${allowedRoles.join(" or ")}`,
          403
        )
      );
      return;
    }

    next();
  };
};
