"use server";
// Member changes. The database function checks who may act (RLS role) and changes the member; only then does the
// service role rewrite the notes, the same way Mark as paid does. Messages returned here are written for people.
import { changeNotes, loadDoc } from "@/app/pay/server";
import { errorText, logError } from "@/lib/errors";
import { dropMember, excludeEdits, renameEdits, splitAllWith, type Edit } from "@/lib/members";
import type { Member } from "@/lib/parse";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type * as Y from "yjs";

type Result = { error?: string; ask?: number };
const FAIL = "Something went wrong. Try again.";

async function members(supabase: Awaited<ReturnType<typeof createClient>>, tripId: string): Promise<Member[]> {
  const { data, error } = await supabase.from("members").select("name, aliases").eq("trip_id", tripId).order("position");
  if (error) throw error;
  return data;
}

/** The member must be in this trip (RLS: and you can open it), since the notes rewritten are `tripId`'s. */
async function inTrip(supabase: Awaited<ReturnType<typeof createClient>>, tripId: string, memberId: string) {
  const { data, error } = await supabase.from("members").select("name").eq("id", memberId).eq("trip_id", tripId).maybeSingle();
  if (error) throw error;
  return data?.name ?? null;
}

/** Applies edits computed from the server's copy of the notes, last first so earlier offsets stay right. */
async function rewrite(tripId: string, edits: (text: string) => Edit[]) {
  const admin = createAdminClient();
  if (!admin) throw new Error("no service role");
  await changeNotes(admin, tripId, (t: Y.Text) => {
    for (const e of [...edits(t.toString())].reverse()) {
      t.delete(e.from, e.to - e.from);
      t.insert(e.from, e.insert);
    }
  });
}

/**
 * Adds `name`. If expenses are split with everyone and `exclude` isn't decided yet, adds nothing and returns how many
 * (`ask`), so the page can ask "Include Marco in them?".
 */
export async function addMember(tripId: string, name: string, exclude?: boolean): Promise<Result> {
  try {
    const supabase = await createClient();
    if (exclude === undefined) {
      const access = await supabase.rpc("has_trip_access", { t: tripId });
      if (access.error || !access.data) return { error: errorText(access) || "You can't edit this trip" };
      const admin = createAdminClient();
      if (!admin) return { error: FAIL };
      const text = (await loadDoc(admin, tripId)).getText("notes").toString();
      const count = splitAllWith(text, [...(await members(supabase, tripId)), { name }], name).length;
      if (count) return { ask: count };
    }
    const res = await supabase.rpc("add_member", { p_trip: tripId, p_name: name });
    if (res.error) return { error: errorText(res) };
    if (exclude) {
      const list = await members(supabase, tripId);
      await rewrite(tripId, (text) => excludeEdits(text, list, name));
    }
    return {};
  } catch (e) {
    logError(e);
    return { error: FAIL };
  }
}

/** Admin. Renames everywhere in the notes; the old name stays as an alias. */
export async function renameMember(tripId: string, memberId: string, name: string): Promise<Result> {
  try {
    const supabase = await createClient();
    if (!(await inTrip(supabase, tripId, memberId))) return { error: FAIL };
    const res = await supabase.rpc("rename_member", { p_member: memberId, p_name: name });
    if (res.error) return { error: errorText(res) };
    const list = await members(supabase, tripId);
    await rewrite(tripId, (text) => renameEdits(text, list, [res.data as string], name));
    return {};
  } catch (e) {
    logError(e);
    return { error: FAIL };
  }
}

/** Admin. `from`'s lines become `into`'s. */
export async function mergeMember(tripId: string, from: string, into: string): Promise<Result> {
  try {
    const supabase = await createClient();
    const intoName = await inTrip(supabase, tripId, into);
    if (!intoName || !(await inTrip(supabase, tripId, from))) return { error: FAIL };
    const res = await supabase.rpc("merge_member", { p_from: from, p_into: into });
    if (res.error) return { error: errorText(res) };
    const list = await members(supabase, tripId);
    await rewrite(tripId, (text) => renameEdits(text, list, res.data as string[], intoName));
    return {};
  } catch (e) {
    logError(e);
    return { error: FAIL };
  }
}

/** What removing someone does to the notes (dropMember), for the admin to confirm. */
export type RemovePreview = { name: string; changes: { before: string; after: string }[]; blocked: string[]; shared: number };

/**
 * Admin. Without `confirmed`: returns the preview and changes nothing. With it: takes them out of the notes, then
 * removes them. Lines that can't be rewritten (they paid, `only <name>`, a repayment) block it.
 */
export async function removeMember(tripId: string, memberId: string, confirmed = false): Promise<Result & { preview?: RemovePreview }> {
  try {
    const supabase = await createClient();
    const name = await inTrip(supabase, tripId, memberId);
    if (!name) return { error: FAIL };
    const isAdmin = await supabase.rpc("is_trip_admin", { t: tripId });
    if (isAdmin.error || !isAdmin.data) return { error: errorText(isAdmin) || "Only the admin can remove people" };
    // The notes are rewritten before the member is removed, so check here what the database would refuse later.
    const trip = await supabase.from("trips").select("archived_at").eq("id", tripId).single();
    if (trip.error) throw trip.error;
    if (trip.data.archived_at) return { error: "This trip is archived. Unarchive it to change who's in it." };
    const list = await members(supabase, tripId);
    if (list.length <= 2) return { error: "A trip needs at least 2 people" };
    const paid = await supabase.from("payments").select("id", { count: "exact", head: true }).or(`payer_id.eq.${memberId},payee_id.eq.${memberId}`);
    if (paid.error) throw paid.error;
    if (paid.count) return { error: `${name} has marked payments, so they can't be removed` };
    const admin = createAdminClient();
    if (!admin) return { error: FAIL };
    const d = dropMember((await loadDoc(admin, tripId)).getText("notes").toString(), list, name);
    if (!confirmed) return { preview: { name, changes: d.changes, blocked: d.blocked, shared: d.shared } };
    if (d.blocked.length) return { error: "The notes changed. Check them and try again." };
    // Recomputed on the server's latest copy; a line that can't be rewritten anymore is left as is (it becomes a `?`).
    if (d.edits.length) await rewrite(tripId, (text) => dropMember(text, list, name).edits);
    const res = await supabase.rpc("remove_member", { p_member: memberId });
    return res.error ? { error: errorText(res) } : {};
  } catch (e) {
    logError(e);
    return { error: FAIL };
  }
}
