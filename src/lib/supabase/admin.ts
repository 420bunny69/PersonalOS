import { createClient } from "@supabase/supabase-js";
import { getSupabaseAdminEnv } from "./env";
import type { Database } from "./types";

/**
 * Server-only Supabase client using SUPABASE_SECRET_KEY (bypasses RLS).
 * Never import this file in Client Components or expose it to the browser.
 */
export function createAdminClient() {
  if (typeof window !== "undefined") {
    throw new Error("createAdminClient() must only be called on the server.");
  }

  const { url, secretKey } = getSupabaseAdminEnv();

  return createClient<Database>(url, secretKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
