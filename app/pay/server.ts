import "server-only";
// Server side of settling up. Everything here runs with the service role, so each caller checks the token first.
import * as Y from "yjs";
import { savedSince, toBase64, toBytea } from "@/lib/doc";
import { imageLink } from "@/lib/img-link";
import type { Admin } from "@/lib/supabase/admin";

export type Qr = { label: string; path: string };
export type PayMember = { id: string; name: string; aliases: string[]; gcash: string | null; qrs: Qr[]; position: number };

const TOKEN = /^[0-9a-f]{64}$/;

/** The member a personal link acts as, or null for a malformed or unknown (or reset) token. */
export async function memberByToken(admin: Admin, token: string) {
  if (!TOKEN.test(token)) return null;
  const { data, error } = await admin
    .from("member_links")
    .select("trip_id, opened_at, member:members(id, name, aliases, gcash, qrs, position)")
    .eq("token", token)
    .maybeSingle<{ trip_id: string; opened_at: string | null; member: PayMember }>();
  if (error) throw error; // a database failure is not "this link doesn't work": callers show a generic error
  return data;
}

/** The trip's notes, rebuilt from the saved updates (same as the notepad's load). */
export async function loadDoc(admin: Admin, tripId: string) {
  const doc = new Y.Doc();
  Y.applyUpdate(doc, (await savedSince(admin, tripId, 0)).update);
  return doc;
}

/** Changes the notes like an editor would: saves the update, then sends it to anyone with the trip open. */
export async function changeNotes(admin: Admin, tripId: string, change: (text: Y.Text) => void) {
  const doc = await loadDoc(admin, tripId);
  const before = Y.encodeStateVector(doc);
  change(doc.getText("notes"));
  const update = Y.encodeStateAsUpdate(doc, before);
  const saved = await admin.from("trip_doc_updates").insert({ trip_id: tripId, update: toBytea(update) });
  if (saved.error) throw saved.error;
  // Best effort: anyone who misses it loads it from the saved updates on their next (re)connect.
  await admin
    .channel(`trip:${tripId}`, { config: { private: true } })
    .httpSend("doc", { u: toBase64(update) })
    .catch(() => {});
}

/** Links to private images, the same all week so the browser can keep its copy (lib/img-link.ts). */
function signed(paths: string[]): Record<string, string> {
  return Object.fromEntries(paths.flatMap((p) => {
    const url = imageLink(p);
    return url ? [[p, url]] : [];
  }));
}

export type Payment = {
  id: string;
  line: string;
  payer: string;
  payee: string;
  amount: number;
  receipt: string | null; // signed URL
  confirmed: boolean;
};
export type PayDetails = Record<string, { gcash: string | null; qrs: { label: string; path: string; url: string }[] }>;

/** What the summary needs to show payment details and payment status, for any page of the trip. */
export async function settleData(admin: Admin, tripId: string, members: PayMember[]) {
  const { data: rows } = await admin
    .from("payments")
    .select("id, line, payer_id, payee_id, amount, receipt_path, confirmed_at")
    .eq("trip_id", tripId)
    .order("created_at");
  const name = (id: string) => members.find((m) => m.id === id)?.name ?? "";
  const urls = signed([
    ...members.flatMap((m) => m.qrs.map((q) => q.path)),
    ...(rows ?? []).flatMap((r) => (r.receipt_path ? [r.receipt_path] : [])),
  ]);
  const details: PayDetails = Object.fromEntries(
    members.map((m) => [m.name, { gcash: m.gcash, qrs: m.qrs.flatMap((q) => (urls[q.path] ? [{ ...q, url: urls[q.path] }] : [])) }]),
  );
  const payments: Payment[] = (rows ?? []).map((r) => ({
    id: r.id,
    line: r.line,
    payer: name(r.payer_id),
    payee: name(r.payee_id),
    amount: r.amount,
    receipt: r.receipt_path ? (urls[r.receipt_path] ?? null) : null,
    confirmed: !!r.confirmed_at,
  }));
  return { details, payments };
}
