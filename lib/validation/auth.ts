import { z } from "zod";

const emailSchema = z.string().trim().max(254).pipe(z.email()).transform((email) => email.toLowerCase());

export const loginCredentialsSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(128),
});

export const registrationSchema = z.object({
  email: emailSchema,
  name: z.string().trim().min(2).max(100),
  password: z.string().min(12).max(128),
});

export const verificationTokenSchema = z.string().min(32).max(128);
export const verificationCodeSchema = z.string().regex(/^\d{8}$/, "Enter the 8-digit code from your email.");
export const emailVerificationCodeSchema = z.object({
  email: emailSchema,
  code: verificationCodeSchema,
}).strict();
export const verificationCodeResendSchema = z.object({ email: emailSchema }).strict();

export const passwordResetRequestSchema = z.object({ email: emailSchema });

export const passwordResetCompletionSchema = z.object({
  token: verificationTokenSchema,
  password: z.string().min(12).max(128),
});

export const accountProfileSchema = z.object({
  name: z.string().trim().min(2).max(100),
}).strict();

export const accountPasswordChangeSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: z.string().min(12).max(128),
}).strict().refine(
  ({ currentPassword, newPassword }) => currentPassword !== newPassword,
  { message: "Choose a password different from your current one.", path: ["newPassword"] },
);

export const emailChangeRequestSchema = z.object({
  email: emailSchema,
  currentPassword: z.string().min(1).max(128),
}).strict();

export const emailChangeCompletionSchema = z.object({ token: verificationTokenSchema }).strict();

export const accountDeletionSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  confirmation: z.literal("DELETE"),
}).strict();
