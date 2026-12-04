import type { DefaultSession } from "next-auth";
import type { AppRole } from "@/lib/auth-roles";

declare module "next-auth" {
  interface User {
    role?: AppRole;
    tokenVersion?: number;
  }

  interface Session {
    user: {
      id: string;
      role: AppRole;
    } & DefaultSession["user"];
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    role?: AppRole;
    tokenVersion?: number;
  }
}
