import { z } from "zod";

export const RoleEnumSchema = z.enum(["USER", "ADMIN"], {
  invalid_type_error: "Role must be either USER or ADMIN",
});

export const RegisterSchema = z.object({
  name: z
    .string({
      invalid_type_error: "Name must be a string",
    })
    .trim()
    .min(2, "Name must be at least 2 characters long")
    .optional(),
  email: z
    .string({
      required_error: "Email is required",
      invalid_type_error: "Email must be a string",
    })
    .trim()
    .toLowerCase()
    .email("Invalid email format"),
  password: z
    .string({
      required_error: "Password is required",
      invalid_type_error: "Password must be a string",
    })
    .min(6, "Password must be at least 6 characters long"),
  role: RoleEnumSchema.optional().default("USER"),
});

export const LoginSchema = z.object({
  email: z
    .string({
      required_error: "Email is required",
      invalid_type_error: "Email must be a string",
    })
    .trim()
    .toLowerCase()
    .email("Invalid email format"),
  password: z
    .string({
      required_error: "Password is required",
      invalid_type_error: "Password must be a string",
    })
    .min(1, "Password is required"),
});

export const RefreshTokenSchema = z.object({
  refreshToken: z
    .string({
      required_error: "Refresh token is required",
      invalid_type_error: "Refresh token must be a string",
    })
    .trim()
    .min(1, "Refresh token cannot be empty"),
});

export type RegisterInput = z.infer<typeof RegisterSchema>;
export type LoginInput = z.infer<typeof LoginSchema>;
export type RefreshTokenInput = z.infer<typeof RefreshTokenSchema>;
