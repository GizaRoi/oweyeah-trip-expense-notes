"use server";
// Deleting a trip, and trimming its notes history. Deleting: the database function checks the admin and the typed title and deletes the rows; then the service
// role removes the trip's stored images (QR codes and receipts live under "<trip id>/").
import { compact } from "@/lib/doc";
import { errorText, logError } from "@/lib/errors";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export async function deleteTrip(tripId: string, title: string): Promise<{ error?: string }> {
  try {
    const supabase = await createClient();
    const res = await supabase.rpc("delete_trip", { p_trip: tripId, p_title: title });
    if (res.error) return { error: errorText(res) };
    // The trip is gone; leftover images only cost storage, so a failure here is logged, not shown.
    const admin = createAdminClient();
    const bucket = admin?.storage.from("pay");
    const folders = (await bucket?.list(tripId))?.data ?? [];
    const paths = (await Promise.all(folders.map(async (f) => ((await bucket!.list(`${tripId}/${f.name}`, { limit: 1000 })).data ?? []).map((x) => `${tripId}/${f.name}/${x.name}`)))).flat();
    if (paths.length) {
      const removed = await bucket!.remove(paths);
      if (removed.error) logError(removed.error);
    }
    return {};
  } catch (e) {
    logError(e);
    return { error: "Something went wrong. Try again." };
  }
}

/**
 * The notepad calls this when a trip has many saved edits: the server folds the old ones into the snapshot and deletes
 * them. Only the server writes snapshots, since a broken one can't be rebuilt once the rows are gone.
 */
export async function compactNotes(tripId: string): Promise<void> {
  try {
    if (typeof tripId !== "string") return;
    const supabase = await createClient();
    const trip = await supabase.from("trips").select("id").eq("id", tripId).maybeSingle(); // RLS: only people on the trip
    const admin = createAdminClient();
    if (!trip.data || !admin) return;
    // 5 minutes back: a save that's still in flight is never folded in (or deleted).
    await compact(admin, tripId, new Date(Date.now() - 5 * 60_000).toISOString());
  } catch (e) {
    logError(e);
  }
}
