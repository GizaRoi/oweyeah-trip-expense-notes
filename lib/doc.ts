// Helpers for storing a trip's Yjs doc in Postgres (bytea rows in trip_doc_updates).
import * as Y from "yjs";

/** Postgres bytea literal, the form PostgREST accepts and returns: \x0a1b… */
export const toBytea = (u: Uint8Array) => "\\x" + Array.from(u, (b) => b.toString(16).padStart(2, "0")).join("");
export const fromBytea = (s: string) => Uint8Array.from(s.slice(2).match(/../g) ?? [], (h) => parseInt(h, 16));

/** For Realtime broadcasts (JSON). Chunked so a large update doesn't overflow the call stack. */
export function toBase64(u: Uint8Array): string {
  let s = "";
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000));
  return btoa(s);
}
export const fromBase64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

/**
 * What `local` has that the server state doesn't, as one update; null when nothing.
 * Used when a trip opens: edits made offline in an earlier visit live only on the phone.
 */
export function unsaved(local: Y.Doc, server: Uint8Array): Uint8Array | null {
  // Deletes don't move the state vector, so check by applying to a copy of the server state.
  const probe = new Y.Doc();
  Y.applyUpdate(probe, server);
  let changed = false;
  probe.on("update", () => (changed = true));
  const diff = Y.encodeStateAsUpdate(local, Y.encodeStateVectorFromUpdate(server));
  Y.applyUpdate(probe, diff);
  probe.destroy();
  return changed ? diff : null;
}

// Structural, so the browser client, the service-role client and the tests' fake all fit.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = { from: (table: string) => any };
type Row = { id: number; update: string; created_at?: string };

/**
 * Everything saved after row `after` (0 = all of it), as one update, plus the id to ask from next time.
 * Rows the snapshot covers are deleted (`compact`), so a device behind the snapshot gets the snapshot too;
 * applying it again is harmless. Errors are thrown as the whole response, so callers can tell offline (status 0).
 */
export async function savedSince(db: Db, tripId: string, after: number) {
  for (let tries = 0; ; tries++) {
    const snap = await db.from("trip_doc_snapshots").select("state, upto_id").eq("trip_id", tripId).gt("upto_id", after).maybeSingle();
    if (snap.error) throw snap;
    const from: number = snap.data?.upto_id ?? after;
    // shortcut: PostgREST returns at most 1000 rows; compaction keeps the tail short, revisit if notes ever load cut off.
    const rows = await db.from("trip_doc_updates").select("id, update").eq("trip_id", tripId).gt("id", from).order("id");
    if (rows.error) throw rows;
    // Compacted between the two reads: rows after `from` may be gone, so read again.
    const now = await db.from("trip_doc_snapshots").select("upto_id").eq("trip_id", tripId).maybeSingle();
    if (now.error) throw now;
    if ((now.data?.upto_id ?? 0) > from && tries < 2) continue;
    const parts = [...(snap.data ? [snap.data.state as string] : []), ...(rows.data as Row[]).map((r) => r.update)].map(fromBytea);
    return {
      update: Y.mergeUpdates([Y.encodeStateAsUpdate(new Y.Doc()), ...parts]),
      lastId: (rows.data as Row[]).at(-1)?.id ?? from,
      rows: rows.data.length as number,
    };
  }
}

/**
 * Server only (service role, after checking access): folds saved rows older than `before` into the trip's snapshot,
 * then deletes them. Returns whether it did. Rows newer than `before` stay, so a save still in flight is never lost.
 */
export async function compact(db: Db, tripId: string, before: string, min = 100) {
  const snap = await db.from("trip_doc_snapshots").select("state, upto_id").eq("trip_id", tripId).maybeSingle();
  if (snap.error) throw snap.error;
  const rows = await db.from("trip_doc_updates").select("id, update, created_at").eq("trip_id", tripId).gt("id", snap.data?.upto_id ?? 0).order("id");
  if (rows.error) throw rows.error;
  // In id order, up to the first new row: everything at or below the last id taken was read, so deleting by id is safe.
  const all = rows.data as Row[];
  const n = all.findIndex((r) => Date.parse(r.created_at!) >= Date.parse(before));
  const old = n < 0 ? all : all.slice(0, n);
  if (old.length < min) return false;
  const state = toBytea(Y.mergeUpdates([...(snap.data ? [snap.data.state as string] : []), ...old.map((r) => r.update)].map(fromBytea)));
  const upto = old.at(-1)!.id;
  // Only over the snapshot we read: an older one written over a newer one would lose the rows between them.
  const saved = snap.data
    ? await db.from("trip_doc_snapshots").update({ state, upto_id: upto }).eq("trip_id", tripId).eq("upto_id", snap.data.upto_id).select("trip_id")
    : await db.from("trip_doc_snapshots").insert({ trip_id: tripId, state, upto_id: upto }).select("trip_id");
  if (saved.error?.code === "23505") return false; // someone else just wrote the first one
  if (saved.error) throw saved.error;
  if (!saved.data.length) return false;
  const gone = await db.from("trip_doc_updates").delete().eq("trip_id", tripId).lte("id", upto);
  if (gone.error) throw gone.error;
  return true;
}
