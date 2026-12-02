import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import { AppError } from "../middlewares/validate.middleware.js";
import type { JwtAccessPayload, JwtRefreshPayload, UserRole } from "../models/user.model.js";

const getAccessSecret = (): string => {
  const secret = process.env.JWT_ACCESS_SECRET;
  if (!secret) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("JWT_ACCESS_SECRET must be defined in production");
    }
    return "dev-library-api-access-secret-key";
  }
  return secret;
};

const getRefreshSecret = (): string => {
  const secret = process.env.JWT_REFRESH_SECRET;
  if (!secret) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("JWT_REFRESH_SECRET must be defined in production");
    }
    return "dev-library-api-refresh-secret-key";
  }
  return secret;
};

export const parseDurationToMs = (duration: string): number => {
  const match = /^(\d+)\s*(ms|s|m|h|d)$/i.exec(duration.trim());
  if (!match) {
    // Default to 7 days if unparseable
    return 7 * 24 * 60 * 60 * 1000;
  }

  const value = Number(match[1]);
  const unit = match[2].toLowerCase();

  switch (unit) {
    case "ms":
      return value;
    case "s":
      return value * 1000;
    case "m":
      return value * 60 * 1000;
    case "h":
      return value * 60 * 60 * 1000;
    case "d":
      return value * 24 * 60 * 60 * 1000;
    default:
      return 7 * 24 * 60 * 60 * 1000;
  }
};

export const hashToken = (token: string): string => {
  return crypto.createHash("sha256").update(token).digest("hex");
};

export const signAccessToken = (user: {
  id: string;
  email: string;
  role: UserRole;
}): string => {
  const expiresIn = (process.env.JWT_ACCESS_EXPIRES_IN || "15m") as jwt.SignOptions["expiresIn"];
  const payload: JwtAccessPayload = {
    sub: user.id,
    userId: user.id,
    email: user.email,
    role: user.role,
    tokenType: "access",
  };

  return jwt.sign(payload, getAccessSecret(), { expiresIn });
};

export const signRefreshToken = (userId: string): { token: string; expiresAt: Date } => {
  const rawExpiresIn = process.env.JWT_REFRESH_EXPIRES_IN || "7d";
  const expiresIn = rawExpiresIn as jwt.SignOptions["expiresIn"];
  const expiresAt = new Date(Date.now() + parseDurationToMs(rawExpiresIn));

  const payload: JwtRefreshPayload = {
    sub: userId,
    userId,
    jti: crypto.randomUUID(),
    tokenType: "refresh",
  };

  const token = jwt.sign(payload, getRefreshSecret(), { expiresIn });
  return { token, expiresAt };
};

export const verifyAccessToken = (token: string): JwtAccessPayload => {
  try {
    const decoded = jwt.verify(token, getAccessSecret()) as JwtAccessPayload;
    if (!decoded || decoded.tokenType !== "access" || !decoded.userId || !decoded.role) {
      throw new AppError("Invalid access token payload", 401);
    }
    return decoded;
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    if (error instanceof jwt.TokenExpiredError) {
      throw new AppError("Access token has expired", 401);
    }
    throw new AppError("Invalid or malformed access token", 401);
  }
};

export const verifyRefreshToken = (token: string): JwtRefreshPayload => {
  try {
    const decoded = jwt.verify(token, getRefreshSecret()) as JwtRefreshPayload;
    if (!decoded || decoded.tokenType !== "refresh" || !decoded.userId) {
      throw new AppError("Invalid refresh token payload", 401);
    }
    return decoded;
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    if (error instanceof jwt.TokenExpiredError) {
      throw new AppError("Refresh token has expired", 401);
    }
    throw new AppError("Invalid or malformed refresh token", 401);
  }
};
