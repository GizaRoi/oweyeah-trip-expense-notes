import "server-only";
import { createClient } from "@supabase/supabase-js";

// Service-role client: bypasses RLS. Server only, and only after checking who may do what (see app/pay/actions.ts).
// Null when the key isn't set (local dev without it): personal links and uploads then don't work, the rest does.
export function createAdminClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) return null;
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export type Admin = NonNullable<ReturnType<typeof createAdminClient>>;
