import { redirect } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import type { Tables } from "@/lib/supabase/types";

export class AdminAuthError extends Error {
  readonly statusCode: 401 | 403;

  constructor(message: string, statusCode: 401 | 403) {
    super(message);
    this.name = "AdminAuthError";
    this.statusCode = statusCode;
  }
}

export type AdminSessionResult =
  | {
      ok: true;
      user: User;
      admin: Tables<"admins">;
      supabase: Awaited<ReturnType<typeof createClient>>;
    }
  | {
      ok: false;
      reason: "unauthenticated" | "forbidden";
    };

/**
 * Verifies the current Supabase Auth user (server-side via getUser()) and
 * confirms membership in public.admins.
 */
export async function getAdminSession(): Promise<AdminSessionResult> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { ok: false, reason: "unauthenticated" };
  }

  const { data: admin, error: adminError } = await supabase
    .from("admins")
    .select("user_id, email, role, created_at")
    .eq("user_id", user.id)
    .maybeSingle();

  if (adminError || !admin) {
    return { ok: false, reason: "forbidden" };
  }

  return { ok: true, user, admin, supabase };
}

/**
 * Guard for Admin & Preview Server Components / Layouts.
 * Redirects unauthenticated or non-admin callers to /admin/login.
 */
export async function requireAdmin() {
  const session = await getAdminSession();
  if (!session.ok) {
    const query = session.reason === "forbidden" ? "?error=forbidden" : "";
    redirect(`/admin/login${query}`);
  }
  return session;
}

/**
 * Guard for Admin Server Actions and Route Handlers.
 * Throws AdminAuthError (401/403) instead of redirecting.
 */
export async function requireAdminAction() {
  const session = await getAdminSession();
  if (!session.ok) {
    if (session.reason === "unauthenticated") {
      throw new AdminAuthError("Authentication required.", 401);
    }
    throw new AdminAuthError("Admin access required.", 403);
  }
  return session;
}
