import { z } from "zod";
import { userRoles } from "@/models/user";

export const adminUserListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(25),
  q: z.string().trim().max(100).transform((value) => value || undefined).optional(),
  status: z.enum(["ALL", "ACTIVE", "SUSPENDED"]).default("ALL"),
  role: z.enum(userRoles).optional(),
}).strict();

export const adminUserUpdateSchema = z.object({
  role: z.enum(userRoles).optional(),
  status: z.enum(["ACTIVE", "SUSPENDED"]).optional(),
}).strict().refine((value) => value.role !== undefined || value.status !== undefined, {
  message: "Choose a role or account status to update.",
});

export const adminUserUpdateRequestSchema = z.object({
  userId: z.string().regex(/^[a-f\d]{24}$/i),
  role: z.enum(userRoles).optional(),
  status: z.enum(["ACTIVE", "SUSPENDED"]).optional(),
}).strict().refine((value) => value.role !== undefined || value.status !== undefined, {
  message: "Choose a role or account status to update.",
});
