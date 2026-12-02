# Secure Your Library API (JWT Auth + Refresh Tokens + RBAC)

An extended, production-ready RESTful API built on top of the Session 6 **Library Book Management API** using **Express 5**, **TypeScript**, **Prisma ORM 7**, **PostgreSQL**, **Zod**, **bcryptjs**, and **JSON Web Tokens (JWT)** with **Role-Based Access Control (RBAC)**.

---

## Project Requirements Checklist (Session 7 — Assignment)

1. **Implement user registration and login** — Implemented `POST /api/auth/register` and `POST /api/auth/login` with **Zod** validation in [`src/routes/auth.routes.ts`](./src/routes/auth.routes.ts), [`src/controllers/auth.controller.ts`](./src/controllers/auth.controller.ts), and [`src/services/auth.service.ts`](./src/services/auth.service.ts).
2. **Store passwords securely using hashing** — Passwords are hashed using `bcryptjs` (`bcrypt.hash` with configurable salt rounds) prior to persistence and verified via `bcrypt.compare`; password hashes are never returned in API responses.
3. **Implement JWT access and refresh tokens** — Short-lived **Access Tokens** (`15m`) and rotating **Refresh Tokens** (`7d`, stored as SHA-256 hashes in the PostgreSQL `RefreshToken` table with revocation & replay protection) implemented in [`src/lib/jwt.ts`](./src/lib/jwt.ts) and [`src/services/auth.service.ts`](./src/services/auth.service.ts) (`POST /api/auth/refresh`, `POST /api/auth/logout`).
4. **Implement authentication middleware** — Implemented `authenticate` middleware in [`src/middlewares/auth.middleware.ts`](./src/middlewares/auth.middleware.ts) validating `Authorization: Bearer <accessToken>` headers, rejecting missing/expired/malformed tokens or misused refresh tokens with `401 Unauthorized`.
5. **Implement `USER` and `ADMIN` roles** — Defined PostgreSQL `enum Role { USER ADMIN }` on the `User` model in [`prisma/schema.prisma`](./prisma/schema.prisma) (defaulting to `USER`) and seeded default `ADMIN` and `USER` accounts in [`prisma/seed.ts`](./prisma/seed.ts).
6. **Protect endpoints using role-based authorization** — Implemented `authorize(...allowedRoles)` middleware in [`src/middlewares/auth.middleware.ts`](./src/middlewares/auth.middleware.ts) and protected all `/api/books` routes in [`src/routes/book.routes.ts`](./src/routes/book.routes.ts).
7. **Test the authentication and authorization flows** — Automated 20-step integration test suite in [`src/test-api.ts`](./src/test-api.ts) verifying registration, `bcrypt` hashing, login, JWT refresh rotation, replay rejection, logout revocation, and the complete Guest / `USER` / `ADMIN` authorization matrix.
8. **Update the README and Postman collection** — Updated this `README.md` and [`postman_collection.json`](./postman_collection.json) with automated token capture scripts.

---

## Role-Based Authorization Matrix

| Action | Endpoint | `ADMIN` | `USER` | Guest (Unauthenticated) |
| :--- | :--- | :---: | :---: | :---: |
| **View Books** | `GET /api/books` | ✅ (`200`) | ✅ (`200`) | ❌ (`401`) |
| **View Book Details** | `GET /api/books/:id` | ✅ (`200`) | ✅ (`200`) | ❌ (`401`) |
| **Add Book** | `POST /api/books` | ✅ (`201`) | ❌ (`403`) | ❌ (`401`) |
| **Update Book** | `PATCH /api/books/:id` | ✅ (`200`) | ❌ (`403`) | ❌ (`401`) |
| **Delete Book** | `DELETE /api/books/:id` | ✅ (`200`) | ❌ (`403`) | ❌ (`401`) |

---

## Tech Stack

- **Runtime**: Node.js (ESM)
- **Framework**: Express.js 5 (`^5.3.0`)
- **Language**: TypeScript (`ES2022` / `NodeNext`, `strict: true`)
- **ORM & Database**: Prisma ORM 7 (`@prisma/client`, `@prisma/adapter-pg`) + PostgreSQL (`pg`)
- **Security & Auth**: `jsonwebtoken` (Access + Refresh JWTs), `bcryptjs` (Password Hashing), Node `crypto` (SHA-256 refresh token hashing)
- **Validation**: Zod (`^3.23.8`)

---

## Project Architecture & Folder Structure

```text
Secure-Your-Library-API/
├── generated/
│   └── prisma/                        # Auto-generated Prisma Client (TypeScript)
├── prisma/
│   ├── migrations/                    # PostgreSQL migrations (Book, Role, User, RefreshToken)
│   ├── schema.prisma                  # Prisma schema defining Role, User, RefreshToken, & Book
│   └── seed.ts                        # Seeds default ADMIN & USER accounts + initial books
├── src/
│   ├── controllers/
│   │   ├── auth.controller.ts         # Register, login, refresh, logout, & /me handlers
│   │   └── book.controller.ts         # Book CRUD HTTP handlers
│   ├── lib/
│   │   ├── jwt.ts                     # JWT signing, verification, & token hashing utilities
│   │   └── prisma.ts                  # PrismaClient singleton with @prisma/adapter-pg
│   ├── middlewares/
│   │   ├── auth.middleware.ts         # authenticate (JWT) & authorize (RBAC) middlewares
│   │   ├── error.middleware.ts        # Centralized 400, 401, 403, 404, 409, & 500 handlers
│   │   └── validate.middleware.ts     # Generic Zod validation middleware & AppError
│   ├── models/
│   │   ├── book.model.ts              # Book TypeScript interface
│   │   └── user.model.ts              # User, Role, & JWT payload TypeScript interfaces
│   ├── routes/
│   │   ├── auth.routes.ts             # /api/auth endpoints
│   │   └── book.routes.ts             # /api/books role-protected endpoints
│   ├── schemas/
│   │   ├── auth.schema.ts             # Zod schemas for register, login, & refresh
│   │   └── book.schema.ts             # Zod schemas for book creation & updates
│   ├── services/
│   │   ├── auth.service.ts            # Password hashing, login, & refresh token rotation
│   │   └── book.service.ts            # Prisma PostgreSQL book CRUD operations
│   ├── app.ts                         # Express app factory & middleware pipeline
│   ├── server.ts                      # HTTP server entry point & graceful shutdown
│   └── test-api.ts                    # 20-step automated Auth, JWT, & RBAC test suite
├── .env.example                       # Sample environment variables
├── AI_USAGE_AND_VERIFICATION.md       # Implementation & verification report
├── package.json                       # Scripts & project dependencies
├── postman_collection.json            # Postman Collection with auto-saved JWT variables
├── prisma.config.ts                   # Prisma 7 configuration
├── tsconfig.json                      # TypeScript compiler configuration
└── README.md                          # Project documentation
```

---

## Getting Started

### 1. Prerequisites
- **Node.js** (v20+)
- **PostgreSQL** (running locally on port `5432`)

### 2. Installation & Configuration

1. Install dependencies:
   ```bash
   npm install
   ```

2. Create `.env` from `.env.example` and configure your PostgreSQL & JWT secrets:
   ```env
   DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/library_books_db?schema=public"
   PORT=3000
   NODE_ENV=development

   JWT_ACCESS_SECRET="library-api-super-secret-access-key-2026"
   JWT_REFRESH_SECRET="library-api-super-secret-refresh-key-2026"
   JWT_ACCESS_EXPIRES_IN="15m"
   JWT_REFRESH_EXPIRES_IN="7d"
   BCRYPT_SALT_ROUNDS=10
   ```

3. Apply Prisma migrations, generate Prisma Client, and seed default accounts & books:
   ```bash
   npm run prisma:migrate
   npm run prisma:generate
   npm run prisma:seed
   ```

4. Start the development server:
   ```bash
   npm run dev
   ```

---

## Default Seeded Credentials

Running `npm run prisma:seed` creates the following ready-to-test accounts:

| Role | Email | Password | Permissions |
| :--- | :--- | :--- | :--- |
| **`ADMIN`** | `admin@library.com` | `Admin@123` | View, View Details, Add, Update, & Delete Books |
| **`USER`** | `user@library.com` | `User@123` | View Books & View Book Details only |

> **Note**: For convenient assignment testing in Postman, `POST /api/auth/register` defaults `role` to `"USER"` when omitted, and also accepts an optional `"role": "ADMIN"` field in non-production environments.

---

## API Endpoints Overview

### Authentication Endpoints (`/api/auth`)

| Method | Endpoint | Auth | Status | Description |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | `201` / `400` / `409` | Register user, hash password, & issue tokens |
| `POST` | `/api/auth/login` | Public | `200` / `401` | Verify credentials & issue access + refresh tokens |
| `POST` | `/api/auth/refresh` | Public | `200` / `401` | Verify & rotate refresh token for new token pair |
| `POST` | `/api/auth/logout` | Public | `200` / `400` | Revoke refresh token in database |
| `GET` | `/api/auth/me` | Bearer JWT | `200` / `401` | Retrieve authenticated user profile |

### Book Management Endpoints (`/api/books`)

| Method | Endpoint | Allowed Roles | Status | Description |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/books` | `USER`, `ADMIN` | `200` / `401` | List all books (`?genre=`, `?available=`, `?search=`) |
| `GET` | `/api/books/:id` | `USER`, `ADMIN` | `200` / `401` / `404` | Retrieve book details by ID |
| `POST` | `/api/books` | `ADMIN` | `201` / `400` / `401` / `403` | Create a new book |
| `PATCH` | `/api/books/:id` | `ADMIN` | `200` / `400` / `401` / `403` / `404` | Partially update a book by ID |
| `DELETE` | `/api/books/:id` | `ADMIN` | `200` / `401` / `403` / `404` | Delete a book by ID |

---

## Testing & Postman Collection

### Automated Test Suite
Run the 20-step automated authentication & RBAC test suite:
```bash
npm test
```

### Postman Collection
1. Import [`postman_collection.json`](./postman_collection.json) into **Postman**.
2. Run **1.3 Login as Seeded USER** or **1.4 Login as Seeded ADMIN** (or **1.1 / 1.2 Register**).
3. Postman test scripts automatically populate `{{accessToken}}`, `{{userAccessToken}}`, `{{adminAccessToken}}`, and `{{refreshToken}}` so you can immediately test all `200`, `201`, `401`, and `403` flows in **2. Books CRUD & Role-Based Authorization**.
