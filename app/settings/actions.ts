"use server";
// Deleting your account: blocked while you're the admin of a trip (delete those first). Otherwise it's leaving every
// trip: the database unlinks your members (their debts still count) and drops your access when the login is deleted.
import { logError } from "@/lib/errors";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export async function deleteAccount(): Promise<{ error?: string; adminOf?: string[] }> {
  try {
    const supabase = await createClient();
    const { data: auth } = await supabase.auth.getUser();
    const uid = auth.user?.id;
    if (!uid) return { error: "Log in again first." };
    const { data, error } = await supabase.from("trip_access").select("trips(title)").eq("user_id", uid).eq("role", "admin");
    if (error) throw error;
    const adminOf = data.flatMap((r) => (r.trips ? [(r.trips as unknown as { title: string }).title] : []));
    if (adminOf.length) return { adminOf };
    const admin = createAdminClient();
    if (!admin) throw new Error("no service role");
    // Checked above as this user (RLS), so the service role deletes only the caller's own login.
    const res = await admin.auth.admin.deleteUser(uid);
    if (res.error) throw res.error;
    await supabase.auth.signOut();
    return {};
  } catch (e) {
    logError(e);
    return { error: "Something went wrong. Try again." };
  }
}
