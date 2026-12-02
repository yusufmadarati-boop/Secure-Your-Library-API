import bcrypt from "bcryptjs";
import { prisma } from "../lib/prisma.js";
import {
  hashToken,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from "../lib/jwt.js";
import { AppError } from "../middlewares/validate.middleware.js";
import type {
  AuthResponse,
  AuthTokens,
  SafeUser,
  UserRole,
} from "../models/user.model.js";
import type { LoginInput, RegisterInput } from "../schemas/auth.schema.js";

const getSaltRounds = (): number => {
  const parsed = Number(process.env.BCRYPT_SALT_ROUNDS);
  return Number.isInteger(parsed) && parsed >= 8 && parsed <= 15 ? parsed : 10;
};

const toSafeUser = (user: {
  id: string;
  name: string | null;
  email: string;
  role: UserRole;
  createdAt: Date;
  updatedAt: Date;
}): SafeUser => ({
  id: user.id,
  name: user.name,
  email: user.email,
  role: user.role,
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
});

export class AuthService {
  /**
   * Issue an access + refresh token pair and store hashed refresh token in PostgreSQL
   */
  private async issueTokensForUser(user: {
    id: string;
    email: string;
    role: UserRole;
  }): Promise<AuthTokens> {
    const accessToken = signAccessToken(user);
    const { token: refreshToken, expiresAt } = signRefreshToken(user.id);

    await prisma.refreshToken.create({
      data: {
        token: hashToken(refreshToken),
        userId: user.id,
        expiresAt,
      },
    });

    return { accessToken, refreshToken };
  }

  /**
   * Register a new user with hashed password and issue JWT tokens
   */
  public async register(input: RegisterInput): Promise<AuthResponse> {
    const existingUser = await prisma.user.findUnique({
      where: { email: input.email },
    });

    if (existingUser) {
      throw new AppError("A user with this email already exists", 409);
    }

    const hashedPassword = await bcrypt.hash(input.password, getSaltRounds());

    const createdUser = await prisma.user.create({
      data: {
        name: input.name ?? null,
        email: input.email,
        password: hashedPassword,
        role: input.role ?? "USER",
      },
    });

    const safeUser = toSafeUser(createdUser);
    const tokens = await this.issueTokensForUser(safeUser);

    return {
      user: safeUser,
      ...tokens,
    };
  }

  /**
   * Authenticate existing user by email & password and issue JWT tokens
   */
  public async login(input: LoginInput): Promise<AuthResponse> {
    const user = await prisma.user.findUnique({
      where: { email: input.email },
    });

    if (!user) {
      throw new AppError("Invalid email or password", 401);
    }

    const isPasswordValid = await bcrypt.compare(input.password, user.password);
    if (!isPasswordValid) {
      throw new AppError("Invalid email or password", 401);
    }

    const safeUser = toSafeUser(user);
    const tokens = await this.issueTokensForUser(safeUser);

    return {
      user: safeUser,
      ...tokens,
    };
  }

  /**
   * Verify and rotate a refresh token to issue new access & refresh tokens
   */
  public async refreshTokens(rawRefreshToken: string): Promise<AuthTokens> {
    const payload = verifyRefreshToken(rawRefreshToken);
    const tokenHash = hashToken(rawRefreshToken);

    const storedToken = await prisma.refreshToken.findUnique({
      where: { token: tokenHash },
      include: { user: true },
    });

    if (!storedToken || storedToken.userId !== payload.userId) {
      throw new AppError("Invalid or unrecognized refresh token", 401);
    }

    if (storedToken.revoked) {
      throw new AppError("Refresh token has been revoked", 401);
    }

    if (storedToken.expiresAt.getTime() <= Date.now()) {
      throw new AppError("Refresh token has expired", 401);
    }

    // Rotate refresh token: revoke the old one and issue a fresh pair
    await prisma.refreshToken.update({
      where: { id: storedToken.id },
      data: { revoked: true },
    });

    return this.issueTokensForUser({
      id: storedToken.user.id,
      email: storedToken.user.email,
      role: storedToken.user.role,
    });
  }

  /**
   * Revoke a refresh token on logout
   */
  public async logout(rawRefreshToken: string): Promise<void> {
    const tokenHash = hashToken(rawRefreshToken);
    await prisma.refreshToken.updateMany({
      where: { token: tokenHash, revoked: false },
      data: { revoked: true },
    });
  }

  /**
   * Get authenticated user's profile
   */
  public async getProfile(userId: string): Promise<SafeUser> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new AppError("Authenticated user no longer exists", 404);
    }

    return toSafeUser(user);
  }
}

export const authService = new AuthService();
