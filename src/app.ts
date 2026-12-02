import express, { Application, Request, Response } from "express";
import cors from "cors";
import authRoutes from "./routes/auth.routes.js";
import bookRoutes from "./routes/book.routes.js";
import { errorHandler, notFoundHandler } from "./middlewares/error.middleware.js";

export const createApp = (): Application => {
  const app = express();

  // Middleware
  app.use(cors());
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  // Root health / welcome route
  app.get("/", (_req: Request, res: Response) => {
    res.status(200).json({
      success: true,
      message: "Welcome to the Secure Library Book Management API",
      version: "3.0.0",
      storage: "PostgreSQL + Prisma ORM",
      security: "JWT (Access + Refresh Tokens) + bcrypt Hashing + RBAC (USER, ADMIN)",
      endpoints: {
        auth: {
          "POST /api/auth/register": "Register a new user (USER or ADMIN)",
          "POST /api/auth/login": "Login with email & password to receive JWT tokens",
          "POST /api/auth/refresh": "Refresh access & refresh tokens",
          "POST /api/auth/logout": "Revoke refresh token",
          "GET /api/auth/me": "Get authenticated user profile (Bearer token)",
        },
        books: {
          "GET /api/books": "Retrieve all books (Roles: USER, ADMIN)",
          "GET /api/books/:id": "Retrieve book details by ID (Roles: USER, ADMIN)",
          "POST /api/books": "Add a new book (Role: ADMIN only)",
          "PATCH /api/books/:id": "Update a book by ID (Role: ADMIN only)",
          "DELETE /api/books/:id": "Delete a book by ID (Role: ADMIN only)",
        },
      },
    });
  });

  // API Routes
  app.use("/api/auth", authRoutes);
  app.use("/api/books", bookRoutes);

  // 404 Handler for undefined routes
  app.use(notFoundHandler);

  // Global Error Handler
  app.use(errorHandler);

  return app;
};
