import { Router } from "express";
import { bookController } from "../controllers/book.controller.js";
import { authenticate, authorize } from "../middlewares/auth.middleware.js";
import { validate } from "../middlewares/validate.middleware.js";
import {
  CreateBookSchema,
  UpdateBookSchema,
  BookIdParamSchema,
} from "../schemas/book.schema.js";

const router = Router();

// All book endpoints require authentication (Guest access denied -> 401)
router.use(authenticate);

// 1. GET /api/books - View Books (Allowed: USER, ADMIN)
router.get("/", authorize("USER", "ADMIN"), bookController.getAllBooks);

// 2. GET /api/books/:id - View Book Details (Allowed: USER, ADMIN)
router.get(
  "/:id",
  authorize("USER", "ADMIN"),
  validate(BookIdParamSchema, "params"),
  bookController.getBookById
);

// 3. POST /api/books - Add Book (Allowed: ADMIN only)
router.post(
  "/",
  authorize("ADMIN"),
  validate(CreateBookSchema, "body"),
  bookController.createBook
);

// 4. PATCH /api/books/:id - Update Book (Allowed: ADMIN only)
router.patch(
  "/:id",
  authorize("ADMIN"),
  validate(BookIdParamSchema, "params"),
  validate(UpdateBookSchema, "body"),
  bookController.updateBook
);

// 5. DELETE /api/books/:id - Delete Book (Allowed: ADMIN only)
router.delete(
  "/:id",
  authorize("ADMIN"),
  validate(BookIdParamSchema, "params"),
  bookController.deleteBook
);

export default router;
