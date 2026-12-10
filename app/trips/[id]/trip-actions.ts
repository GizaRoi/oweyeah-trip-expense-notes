"use server";
// Deleting a trip: the database function checks the admin and the typed title and deletes the rows; then the service
// role removes the trip's stored images (QR codes and receipts live under "<trip id>/").
import { errorText } from "@/lib/errors";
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
      if (removed.error) console.error(removed.error);
    }
    return {};
  } catch (e) {
    console.error(e);
    return { error: "Something went wrong. Try again." };
  }
}
