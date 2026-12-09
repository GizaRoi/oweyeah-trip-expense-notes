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
