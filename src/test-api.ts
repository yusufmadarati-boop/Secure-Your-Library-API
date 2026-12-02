import "dotenv/config";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import http from "node:http";
import bcrypt from "bcryptjs";
import type { PrismaClient } from "../generated/prisma/client.js";

/**
 * Lightweight in-memory Prisma-compatible store used ONLY as a fallback when
 * DATABASE_URL is not configured (e.g. CI / sandboxed verification).
 * When DATABASE_URL is set, tests execute directly against PostgreSQL.
 */
function createInMemoryPrismaMock(): PrismaClient {
  type UserRow = {
    id: string;
    name: string | null;
    email: string;
    password: string;
    role: "USER" | "ADMIN";
    createdAt: Date;
    updatedAt: Date;
  };
  type RefreshTokenRow = {
    id: string;
    token: string;
    userId: string;
    revoked: boolean;
    expiresAt: Date;
    createdAt: Date;
  };
  type BookRow = {
    id: string;
    title: string;
    author: string;
    genre: string;
    available: boolean;
    createdAt: Date;
    updatedAt: Date;
  };

  const users = new Map<string, UserRow>();
  const refreshTokens = new Map<string, RefreshTokenRow>();
  const books = new Map<string, BookRow>();

  const now = new Date();
  books.set("1", {
    id: "1",
    title: "Clean Code",
    author: "Robert C. Martin",
    genre: "Software Engineering",
    available: true,
    createdAt: now,
    updatedAt: now,
  });
  books.set("2", {
    id: "2",
    title: "The Pragmatic Programmer",
    author: "Andrew Hunt & David Thomas",
    genre: "Programming",
    available: false,
    createdAt: now,
    updatedAt: now,
  });
  books.set("3", {
    id: "3",
    title: "Design Patterns: Elements of Reusable Object-Oriented Software",
    author: "Erich Gamma, Richard Helm, Ralph Johnson, John Vlissides",
    genre: "Software Architecture",
    available: true,
    createdAt: now,
    updatedAt: now,
  });

  const mock = {
    user: {
      findUnique: async ({ where }: any) => {
        if (where.id) return users.get(where.id) ?? null;
        if (where.email) {
          for (const u of users.values()) {
            if (u.email === where.email) return u;
          }
        }
        return null;
      },
      create: async ({ data }: any) => {
        for (const u of users.values()) {
          if (u.email === data.email) {
            const err: any = new Error("Unique constraint failed on email");
            err.code = "P2002";
            throw err;
          }
        }
        const ts = new Date();
        const row: UserRow = {
          id: data.id ?? crypto.randomUUID(),
          name: data.name ?? null,
          email: data.email,
          password: data.password,
          role: data.role ?? "USER",
          createdAt: ts,
          updatedAt: ts,
        };
        users.set(row.id, row);
        return row;
      },
      deleteMany: async ({ where }: any) => {
        let count = 0;
        for (const [id, u] of users.entries()) {
          if (where?.email?.in?.includes(u.email) || where?.email === u.email) {
            users.delete(id);
            count++;
          }
        }
        return { count };
      },
    },
    refreshToken: {
      create: async ({ data }: any) => {
        const row: RefreshTokenRow = {
          id: crypto.randomUUID(),
          token: data.token,
          userId: data.userId,
          revoked: data.revoked ?? false,
          expiresAt: data.expiresAt,
          createdAt: new Date(),
        };
        refreshTokens.set(row.id, row);
        return row;
      },
      findUnique: async ({ where, include }: any) => {
        let found: RefreshTokenRow | null = null;
        if (where.id) found = refreshTokens.get(where.id) ?? null;
        else if (where.token) {
          for (const rt of refreshTokens.values()) {
            if (rt.token === where.token) {
              found = rt;
              break;
            }
          }
        }
        if (!found) return null;
        if (include?.user) {
          return { ...found, user: users.get(found.userId) ?? null };
        }
        return found;
      },
      update: async ({ where, data }: any) => {
        const existing = refreshTokens.get(where.id);
        if (!existing) throw new Error("RefreshToken not found");
        const updated = { ...existing, ...data };
        refreshTokens.set(where.id, updated);
        return updated;
      },
      updateMany: async ({ where, data }: any) => {
        let count = 0;
        for (const [id, rt] of refreshTokens.entries()) {
          if (
            (where.token === undefined || rt.token === where.token) &&
            (where.revoked === undefined || rt.revoked === where.revoked)
          ) {
            refreshTokens.set(id, { ...rt, ...data });
            count++;
          }
        }
        return { count };
      },
    },
    book: {
      findMany: async ({ where }: any = {}) => {
        let list = Array.from(books.values());
        if (where?.genre?.equals) {
          const g = String(where.genre.equals).toLowerCase();
          list = list.filter((b) => b.genre.toLowerCase() === g);
        }
        if (where?.available !== undefined) {
          list = list.filter((b) => b.available === where.available);
        }
        if (Array.isArray(where?.OR)) {
          list = list.filter((b) =>
            where.OR.some((cond: any) => {
              if (cond.title?.contains) {
                return b.title.toLowerCase().includes(cond.title.contains.toLowerCase());
              }
              if (cond.author?.contains) {
                return b.author.toLowerCase().includes(cond.author.contains.toLowerCase());
              }
              if (cond.genre?.contains) {
                return b.genre.toLowerCase().includes(cond.genre.contains.toLowerCase());
              }
              return false;
            })
          );
        }
        return list;
      },
      findUnique: async ({ where }: any) => books.get(where.id) ?? null,
      create: async ({ data }: any) => {
        const ts = new Date();
        const row: BookRow = {
          id: data.id ?? crypto.randomUUID(),
          title: data.title,
          author: data.author,
          genre: data.genre,
          available: data.available ?? true,
          createdAt: ts,
          updatedAt: ts,
        };
        books.set(row.id, row);
        return row;
      },
      update: async ({ where, data }: any) => {
        const existing = books.get(where.id);
        if (!existing) return null;
        const updated: BookRow = {
          ...existing,
          ...data,
          updatedAt: new Date(),
        };
        books.set(where.id, updated);
        return updated;
      },
      delete: async ({ where }: any) => {
        const existing = books.get(where.id);
        books.delete(where.id);
        return existing;
      },
      upsert: async ({ where, update, create }: any) => {
        const existing = books.get(where.id);
        if (existing) {
          const updated = { ...existing, ...update, updatedAt: new Date() };
          books.set(where.id, updated);
          return updated;
        }
        const ts = new Date();
        const created: BookRow = { ...create, createdAt: ts, updatedAt: ts };
        books.set(created.id, created);
        return created;
      },
    },
    $disconnect: async () => {},
  };

  return mock as unknown as PrismaClient;
}

async function runTests() {
  const usingRealDb = Boolean(process.env.DATABASE_URL);
  if (!usingRealDb) {
    console.log(
      "[Test Setup] DATABASE_URL not set -> using isolated in-memory Prisma test store."
    );
    (globalThis as { __TEST_PRISMA__?: PrismaClient }).__TEST_PRISMA__ =
      createInMemoryPrismaMock();
  } else {
    console.log("[Test Setup] DATABASE_URL detected -> testing against PostgreSQL.");
  }

  const { createApp } = await import("./app.js");
  const { prisma } = await import("./lib/prisma.js");

  const startTestServer = async (port: number): Promise<http.Server> => {
    const app = createApp();
    const srv = http.createServer(app);
    await new Promise<void>((resolve) => srv.listen(port, "127.0.0.1", () => resolve()));
    return srv;
  };

  const stopTestServer = async (srv: http.Server): Promise<void> => {
    await new Promise<void>((resolve, reject) =>
      srv.close((err) => (err ? reject(err) : resolve()))
    );
  };

  const port = 3099;
  const baseUrl = `http://127.0.0.1:${port}`;
  const server = await startTestServer(port);
  console.log(`Test server listening on ${baseUrl}`);

  const runId = Date.now();
  const testUserEmail = `test.user.${runId}@library.com`;
  const testAdminEmail = `test.admin.${runId}@library.com`;
  const testUserPassword = "UserPass@123";
  const testAdminPassword = "AdminPass@123";

  let userAccessToken = "";
  let userRefreshToken = "";
  let adminAccessToken = "";
  let createdBookId = "";

  try {
    // Ensure book "1" exists when running against a fresh PostgreSQL DB
    if (usingRealDb) {
      await prisma.book.upsert({
        where: { id: "1" },
        update: {},
        create: {
          id: "1",
          title: "Clean Code",
          author: "Robert C. Martin",
          genre: "Software Engineering",
          available: true,
        },
      });
    }

    // 1. Public Health Check
    console.log("\n[1/20] GET / (Public Health & Security Overview)...");
    let res = await fetch(`${baseUrl}/`);
    let body: any = await res.json();
    assert.equal(res.status, 200);
    assert.equal(body.success, true);
    console.log("  PASS -> Status:", res.status, "| Version:", body.version);

    // 2. Guest Access Check (All 5 Book Actions MUST return 401 Unauthorized)
    console.log("\n[2/20] Guest Authorization Matrix (All 5 Book Endpoints -> 401)...");
    const guestChecks = [
      { method: "GET", path: "/api/books" },
      { method: "GET", path: "/api/books/1" },
      {
        method: "POST",
        path: "/api/books",
        body: { title: "X", author: "Y", genre: "Z" },
      },
      { method: "PATCH", path: "/api/books/1", body: { available: false } },
      { method: "DELETE", path: "/api/books/1" },
    ];

    for (const check of guestChecks) {
      const r = await fetch(`${baseUrl}${check.path}`, {
        method: check.method,
        headers: check.body ? { "Content-Type": "application/json" } : {},
        body: check.body ? JSON.stringify(check.body) : undefined,
      });
      assert.equal(
        r.status,
        401,
        `Expected Guest ${check.method} ${check.path} to return 401, got ${r.status}`
      );
    }
    console.log("  PASS -> Guest blocked from View, Details, Add, Update, and Delete (all 401)");

    // 3. Register USER & Verify Password Hashing
    console.log("\n[3/20] POST /api/auth/register (Register USER + Verify bcrypt Hashing)...");
    res = await fetch(`${baseUrl}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Regular User",
        email: testUserEmail,
        password: testUserPassword,
      }),
    });
    body = await res.json();
    assert.equal(res.status, 201);
    assert.equal(body.success, true);
    assert.equal(body.data.user.email, testUserEmail);
    assert.equal(body.data.user.role, "USER");
    assert.equal("password" in body.data.user, false, "Password must never be exposed in API response");
    assert.ok(body.data.accessToken && body.data.refreshToken);

    const dbUser = await prisma.user.findUnique({ where: { email: testUserEmail } });
    assert.ok(dbUser, "Registered user must be stored in database");
    assert.notEqual(dbUser.password, testUserPassword, "Password must not be stored in plaintext");
    assert.ok(dbUser.password.startsWith("$2"), "Password must be hashed with bcrypt");
    assert.equal(await bcrypt.compare(testUserPassword, dbUser.password), true);
    console.log("  PASS -> Status: 201 | Role: USER | bcrypt hash verified:", dbUser.password.slice(0, 12) + "...");

    // 4. Duplicate Registration -> 409 Conflict
    console.log("\n[4/20] POST /api/auth/register (Duplicate Email -> 409)...");
    res = await fetch(`${baseUrl}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: testUserEmail,
        password: testUserPassword,
      }),
    });
    assert.equal(res.status, 409);
    console.log("  PASS -> Status: 409 Conflict");

    // 5. Invalid Registration Payload -> 400 Validation Error
    console.log("\n[5/20] POST /api/auth/register (Invalid Email & Short Password -> 400)...");
    res = await fetch(`${baseUrl}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "not-an-email",
        password: "123",
      }),
    });
    body = await res.json();
    assert.equal(res.status, 400);
    assert.equal(body.message, "Validation failed");
    console.log("  PASS -> Status: 400 | Validation Errors:", body.errors.length);

    // 6. Register ADMIN User
    console.log("\n[6/20] POST /api/auth/register (Register ADMIN)...");
    res = await fetch(`${baseUrl}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Library Admin",
        email: testAdminEmail,
        password: testAdminPassword,
        role: "ADMIN",
      }),
    });
    body = await res.json();
    assert.equal(res.status, 201);
    assert.equal(body.data.user.role, "ADMIN");
    console.log("  PASS -> Status: 201 | Role: ADMIN");

    // 7. Login with Invalid Password -> 401
    console.log("\n[7/20] POST /api/auth/login (Wrong Password -> 401)...");
    res = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: testUserEmail,
        password: "WrongPassword999",
      }),
    });
    assert.equal(res.status, 401);
    console.log("  PASS -> Status: 401 Unauthorized");

    // 8. Login as USER -> 200 + Tokens
    console.log("\n[8/20] POST /api/auth/login (Valid USER Login -> 200)...");
    res = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: testUserEmail,
        password: testUserPassword,
      }),
    });
    body = await res.json();
    assert.equal(res.status, 200);
    userAccessToken = body.data.accessToken;
    userRefreshToken = body.data.refreshToken;
    assert.ok(userAccessToken && userRefreshToken);
    console.log("  PASS -> Status: 200 | Received USER access & refresh tokens");

    // 9. Login as ADMIN -> 200 + Tokens
    console.log("\n[9/20] POST /api/auth/login (Valid ADMIN Login -> 200)...");
    res = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: testAdminEmail,
        password: testAdminPassword,
      }),
    });
    body = await res.json();
    assert.equal(res.status, 200);
    adminAccessToken = body.data.accessToken;
    assert.ok(adminAccessToken);
    console.log("  PASS -> Status: 200 | Received ADMIN access & refresh tokens");

    // 10. Authentication Middleware: GET /api/auth/me + Reject Refresh Token as Access Token
    console.log("\n[10/20] GET /api/auth/me (Valid Access Token vs Misused Refresh Token)...");
    res = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${userAccessToken}` },
    });
    body = await res.json();
    assert.equal(res.status, 200);
    assert.equal(body.data.email, testUserEmail);

    const badTypeRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${userRefreshToken}` },
    });
    assert.equal(badTypeRes.status, 401, "Refresh token must not be accepted as Bearer access token");
    console.log("  PASS -> Access token accepted (200) & refresh token rejected on protected route (401)");

    // 11. Refresh Token Rotation -> 200, Old Refresh Token -> 401
    console.log("\n[11/20] POST /api/auth/refresh (Token Rotation & Replay Protection)...");
    const oldRefreshToken = userRefreshToken;
    res = await fetch(`${baseUrl}/api/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken: oldRefreshToken }),
    });
    body = await res.json();
    assert.equal(res.status, 200);
    userAccessToken = body.data.accessToken;
    userRefreshToken = body.data.refreshToken;
    assert.notEqual(userRefreshToken, oldRefreshToken);

    const replayRes = await fetch(`${baseUrl}/api/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken: oldRefreshToken }),
    });
    assert.equal(replayRes.status, 401, "Rotated old refresh token must be rejected");
    console.log("  PASS -> Refresh rotated tokens (200) & blocked old refresh token replay (401)");

    // 12. USER Role: View Books (Allowed -> 200)
    console.log("\n[12/20] USER Role -> GET /api/books (Allowed -> 200)...");
    res = await fetch(`${baseUrl}/api/books`, {
      headers: { Authorization: `Bearer ${userAccessToken}` },
    });
    body = await res.json();
    assert.equal(res.status, 200);
    assert.ok(body.count >= 1);
    console.log("  PASS -> Status: 200 | Books Count:", body.count);

    // 13. USER Role: View Book Details (Allowed -> 200)
    console.log("\n[13/20] USER Role -> GET /api/books/1 (Allowed -> 200)...");
    res = await fetch(`${baseUrl}/api/books/1`, {
      headers: { Authorization: `Bearer ${userAccessToken}` },
    });
    body = await res.json();
    assert.equal(res.status, 200);
    assert.equal(body.data.id, "1");
    console.log("  PASS -> Status: 200 | Book Title:", body.data.title);

    // 14. USER Role: Add, Update, Delete Book (Forbidden -> 403)
    console.log("\n[14/20] USER Role -> POST, PATCH, DELETE /api/books (Forbidden -> 403)...");
    const userPost = await fetch(`${baseUrl}/api/books`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${userAccessToken}`,
      },
      body: JSON.stringify({
        title: "Unauthorized Book",
        author: "User",
        genre: "Test",
      }),
    });
    assert.equal(userPost.status, 403);

    const userPatch = await fetch(`${baseUrl}/api/books/1`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${userAccessToken}`,
      },
      body: JSON.stringify({ available: false }),
    });
    assert.equal(userPatch.status, 403);

    const userDelete = await fetch(`${baseUrl}/api/books/1`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${userAccessToken}` },
    });
    assert.equal(userDelete.status, 403);
    console.log("  PASS -> USER blocked from Add (403), Update (403), and Delete (403)");

    // 15. ADMIN Role: Add Book (Allowed -> 201)
    console.log("\n[15/20] ADMIN Role -> POST /api/books (Allowed -> 201)...");
    res = await fetch(`${baseUrl}/api/books`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${adminAccessToken}`,
      },
      body: JSON.stringify({
        title: "Refactoring: Improving the Design of Existing Code",
        author: "Martin Fowler",
        genre: "Software Design",
        available: true,
      }),
    });
    body = await res.json();
    assert.equal(res.status, 201);
    createdBookId = body.data.id;
    console.log("  PASS -> Status: 201 | Created Book ID:", createdBookId);

    // 16. ADMIN Role: View Book & View Book Details (Allowed -> 200)
    console.log("\n[16/20] ADMIN Role -> GET /api/books & GET /api/books/:id (Allowed -> 200)...");
    res = await fetch(`${baseUrl}/api/books`, {
      headers: { Authorization: `Bearer ${adminAccessToken}` },
    });
    assert.equal(res.status, 200);

    res = await fetch(`${baseUrl}/api/books/${createdBookId}`, {
      headers: { Authorization: `Bearer ${adminAccessToken}` },
    });
    body = await res.json();
    assert.equal(res.status, 200);
    assert.equal(body.data.author, "Martin Fowler");
    console.log("  PASS -> Status: 200 | Retrieved Book:", body.data.title);

    // 17. ADMIN Role: Update Book (Allowed -> 200)
    console.log("\n[17/20] ADMIN Role -> PATCH /api/books/:id (Allowed -> 200)...");
    res = await fetch(`${baseUrl}/api/books/${createdBookId}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${adminAccessToken}`,
      },
      body: JSON.stringify({
        available: false,
        genre: "Computer Science",
      }),
    });
    body = await res.json();
    assert.equal(res.status, 200);
    assert.equal(body.data.available, false);
    assert.equal(body.data.genre, "Computer Science");
    console.log("  PASS -> Status: 200 | Updated Genre:", body.data.genre);

    // 18. ADMIN Role: Delete Book (Allowed -> 200) & Confirm 404
    console.log("\n[18/20] ADMIN Role -> DELETE /api/books/:id (Allowed -> 200)...");
    res = await fetch(`${baseUrl}/api/books/${createdBookId}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${adminAccessToken}` },
    });
    assert.equal(res.status, 200);

    const afterDelete = await fetch(`${baseUrl}/api/books/${createdBookId}`, {
      headers: { Authorization: `Bearer ${adminAccessToken}` },
    });
    assert.equal(afterDelete.status, 404);
    console.log("  PASS -> Status: 200 Deleted & Verified 404 afterward");

    // 19. Logout & Revoke Refresh Token
    console.log("\n[19/20] POST /api/auth/logout (Revoke Refresh Token)...");
    res = await fetch(`${baseUrl}/api/auth/logout`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken: userRefreshToken }),
    });
    assert.equal(res.status, 200);
    console.log("  PASS -> Status: 200 Logged out");

    // 20. Refresh After Logout -> 401
    console.log("\n[20/20] POST /api/auth/refresh After Logout (401 Expected)...");
    res = await fetch(`${baseUrl}/api/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken: userRefreshToken }),
    });
    assert.equal(res.status, 401);
    console.log("  PASS -> Status: 401 Revoked refresh token rejected");

    console.log(
      "\nALL 20 AUTHENTICATION, JWT ROTATION, BCRYPT HASHING, AND RBAC TESTS PASSED SUCCESSFULLY!"
    );
  } finally {
    if (usingRealDb) {
      await prisma.user
        .deleteMany({
          where: { email: { in: [testUserEmail, testAdminEmail] } },
        })
        .catch(() => {});
    }
    await stopTestServer(server).catch(() => {});
    await prisma.$disconnect();
  }
}

runTests().catch((err) => {
  console.error("Test suite failed:", err);
  process.exit(1);
});
