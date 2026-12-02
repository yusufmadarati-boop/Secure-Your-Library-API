import { Request, Response, NextFunction } from "express";
import { authService } from "../services/auth.service.js";
import { AppError } from "../middlewares/validate.middleware.js";
import type {
  LoginInput,
  RefreshTokenInput,
  RegisterInput,
} from "../schemas/auth.schema.js";

export class AuthController {
  /**
   * POST /api/auth/register
   * Register a new user and return user profile + access & refresh tokens
   */
  public register = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const input = req.body as RegisterInput;
      const result = await authService.register(input);

      res.status(201).json({
        success: true,
        message: "User registered successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * POST /api/auth/login
   * Authenticate user credentials and return user profile + access & refresh tokens
   */
  public login = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const input = req.body as LoginInput;
      const result = await authService.login(input);

      res.status(200).json({
        success: true,
        message: "Login successful",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * POST /api/auth/refresh
   * Rotate refresh token and issue a new access + refresh token pair
   */
  public refresh = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { refreshToken } = req.body as RefreshTokenInput;
      const tokens = await authService.refreshTokens(refreshToken);

      res.status(200).json({
        success: true,
        message: "Tokens refreshed successfully",
        data: tokens,
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * POST /api/auth/logout
   * Revoke refresh token
   */
  public logout = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { refreshToken } = req.body as RefreshTokenInput;
      await authService.logout(refreshToken);

      res.status(200).json({
        success: true,
        message: "Logged out successfully",
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * GET /api/auth/me
   * Get the currently authenticated user's profile
   */
  public me = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        throw new AppError("Authentication required", 401);
      }

      const profile = await authService.getProfile(req.user.id);

      res.status(200).json({
        success: true,
        data: profile,
      });
    } catch (error) {
      next(error);
    }
  };
}

export const authController = new AuthController();
