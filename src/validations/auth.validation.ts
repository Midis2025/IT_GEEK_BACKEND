import { z } from "zod";
import { ROLES, ALL_PERMISSIONS } from "../types/constants";

export const strongPasswordSchema = z
  .string()
  .min(10, "Password must be at least 10 characters")
  .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
  .regex(/[a-z]/, "Password must contain at least one lowercase letter")
  .regex(/[0-9]/, "Password must contain at least one number")
  .regex(/[^A-Za-z0-9]/, "Password must contain at least one special character");

export const initialSetupSchema = z
  .object({
    name: z.string().min(2, "Name must be at least 2 characters").trim(),
    email: z.string().email("Invalid email address").toLowerCase().trim(),
    password: strongPasswordSchema,
    confirmPassword: z.string().min(1, "Please confirm your password"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const initialSetupMfaVerifySchema = z.object({
  tempToken: z.string().min(1, "Setup session token is required"),
  totpCode: z
    .string()
    .length(6, "Verification code must be exactly 6 digits")
    .regex(/^\d+$/, "Verification code must be numeric"),
});

export const loginSchema = z.object({
  email: z.string().email("Invalid email address").toLowerCase().trim(),
  password: z.string().min(1, "Password is required"),
});

export const mfaVerifySchema = z.object({
  token: z.string().length(6, "MFA code must be exactly 6 digits").regex(/^\d+$/, "MFA code must be numeric"),
  tempToken: z.string().min(1, "Authentication session token is required"),
});

export const mfaRecoverySchema = z.object({
  recoveryCode: z.string().min(8, "Recovery code is required").trim(),
  tempToken: z.string().min(1, "Authentication session token is required"),
});

export const inviteEmployeeSchema = z.object({
  email: z.string().email("Invalid email address").toLowerCase().trim(),
  role: z.enum(ROLES),
  permissions: z.array(z.enum(ALL_PERMISSIONS)).optional(),
});

export const acceptInvitationSchema = z.object({
  token: z.string().min(1, "Invitation token is required"),
  name: z.string().min(2, "Name must be at least 2 characters").trim(),
  password: strongPasswordSchema,
});

export const forgotPasswordSchema = z.object({
  email: z.string().email("Invalid email address").toLowerCase().trim(),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(1, "Reset token is required"),
  password: strongPasswordSchema,
});
