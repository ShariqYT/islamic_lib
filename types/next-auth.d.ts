import type { DefaultSession } from "next-auth";
import type { UserRole } from "@/models/user";

declare module "next-auth" {
  interface User {
    role: UserRole;
    sessionVersion: number;
  }

  interface Session {
    user: DefaultSession["user"] & {
      id: string;
      role: UserRole;
    };
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    role?: UserRole;
    sessionVersion?: number;
  }
}
