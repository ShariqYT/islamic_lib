"use server";

import { AuthError } from "next-auth";
import { signIn } from "@/auth";
import { safeCallbackPath } from "@/lib/auth/redirect";
import { loginCredentialsSchema } from "@/lib/validation/auth";

export interface LoginActionState {
  error?: string;
  redirectTo?: string;
}

export async function loginAction(_previous: LoginActionState, formData: FormData): Promise<LoginActionState> {
  const parsed = loginCredentialsSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) return { error: "Enter a valid email and password." };

  try {
    await signIn("credentials", {
      ...parsed.data,
      adminOnly: formData.get("adminOnly") === "true" ? "true" : "false",
      redirect: false,
    });
  } catch (error) {
    if (error instanceof AuthError) {
      return { error: "We couldn’t sign you in. Check your details and verify your email address." };
    }
    throw error;
  }

  // A new document discards the signed-out shared layout and session caches.
  return { redirectTo: safeCallbackPath(formData.get("callbackUrl"), formData.get("adminOnly") === "true" ? "/admin" : "/library") };
}
