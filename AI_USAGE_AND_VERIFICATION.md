# AI Usage & Security Verification Documentation

**Project**: Secure Your Library API — Session 7 Assignment (JWT Authentication, Refresh Token Rotation, & Role-Based Authorization)

---

## 1. Security Architecture Overview

Building on the Session 6 **Prisma ORM + PostgreSQL** Library API, the following security layers were engineered and verified:

1. **Database Schema (`prisma/schema.prisma`)**:
   - Added `enum Role { USER ADMIN }`.
   - Added `User` model (`id`, `name`, `email @unique`, `password`, `role @default(USER)`, `createdAt`, `updatedAt`).
   - Added `RefreshToken` model (`id`, `token @unique`, `userId`, `revoked`, `expiresAt`, `createdAt`) with cascading delete on `User`.
2. **Secure Password Hashing (`src/services/auth.service.ts`)**:
   - Uses `bcryptjs` (`bcrypt.hash` & `bcrypt.compare`) with configurable salt rounds (`BCRYPT_SALT_ROUNDS`, default `10`).
   - Strips password hashes via `toSafeUser()` on all responses.
3. **JWT Access & Rotating Refresh Tokens (`src/lib/jwt.ts` & `src/services/auth.service.ts`)**:
   - **Access Tokens**: Signed with `JWT_ACCESS_SECRET` (`15m` default) carrying `{ sub, userId, email, role, tokenType: "access" }`.
   - **Refresh Tokens**: Signed with `JWT_REFRESH_SECRET` (`7d` default) carrying `{ sub, userId, jti, tokenType: "refresh" }`, persisted as SHA-256 hashes in PostgreSQL, rotated on `POST /api/auth/refresh` (old token immediately marked `revoked: true`), and revoked on `POST /api/auth/logout`.
4. **Authentication & RBAC Middlewares (`src/middlewares/auth.middleware.ts`)**:
   - `authenticate`: Validates `Authorization: Bearer <token>`, enforces `tokenType === "access"`, and populates `req.user`.
   - `authorize(...allowedRoles)`: Enforces role permissions (`403 Forbidden` when role is insufficient).

---

## 2. Automated Verification Log (`npm test`)

- **TypeScript Build (`npm run build`)**: Exited with code `0` (zero errors).
- **Integration Test Suite (`npm test`)**: All **20/20** authentication and authorization assertions passed:
  - `[1/20]` Public health endpoint (`200 OK`)
  - `[2/20]` Guest blocked across all 5 book endpoints (`GET`, `GET /:id`, `POST`, `PATCH /:id`, `DELETE /:id` -> `401 Unauthorized`)
  - `[3/20]` `USER` registration (`201 Created`) + direct DB verification of `bcrypt` `$2b$10$...` password hash
  - `[4/20]` Duplicate email registration rejected (`409 Conflict`)
  - `[5/20]` Invalid email / short password rejected by Zod (`400 Bad Request`)
  - `[6/20]` `ADMIN` registration (`201 Created`)
  - `[7/20]` Invalid login password rejected (`401 Unauthorized`)
  - `[8/20]` Valid `USER` login (`200 OK`, tokens issued)
  - `[9/20]` Valid `ADMIN` login (`200 OK`, tokens issued)
  - `[10/20]` `/api/auth/me` accepts valid access token (`200 OK`) and rejects misused refresh token (`401 Unauthorized`)
  - `[11/20]` Refresh token rotation issues new token pair (`200 OK`) and blocks replay of rotated token (`401 Unauthorized`)
  - `[12/20]` `USER` allowed on `GET /api/books` (`200 OK`)
  - `[13/20]` `USER` allowed on `GET /api/books/:id` (`200 OK`)
  - `[14/20]` `USER` forbidden on `POST`, `PATCH`, and `DELETE /api/books` (`403 Forbidden`)
  - `[15/20]` `ADMIN` allowed on `POST /api/books` (`201 Created`)
  - `[16/20]` `ADMIN` allowed on `GET /api/books` and `GET /api/books/:id` (`200 OK`)
  - `[17/20]` `ADMIN` allowed on `PATCH /api/books/:id` (`200 OK`)
  - `[18/20]` `ADMIN` allowed on `DELETE /api/books/:id` (`200 OK`) + verified `404 Not Found` afterward
  - `[19/20]` `POST /api/auth/logout` revokes refresh token (`200 OK`)
  - `[20/20]` `POST /api/auth/refresh` after logout rejected (`401 Unauthorized`)
