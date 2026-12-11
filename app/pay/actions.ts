"use server";
// Viewer actions through a personal link (no login). The token is the only key: each action looks up its member
// and does only what that member may do. Messages returned here are written for people; nothing raw goes back.
import { logError } from "@/lib/errors";
import { checkImage } from "@/lib/image";
import { appendText, lineRange, normalizeGcash, parsePesos, paymentLine } from "@/lib/pay";
import { createAdminClient, type Admin } from "@/lib/supabase/admin";
import { changeNotes, memberByToken, type Qr } from "./server";

type Result = { error?: string };
const FAIL = "Something went wrong. Try again.";

/** Runs `act` as the link's member. Any unexpected failure becomes a generic message (and a log line). */
async function asMember(token: unknown, act: (admin: Admin, me: NonNullable<Awaited<ReturnType<typeof memberByToken>>>) => Promise<Result>) {
  const admin = createAdminClient();
  if (!admin) return { error: FAIL };
  try {
    const me = typeof token === "string" ? await memberByToken(admin, token) : null;
    if (!me) return { error: "This link doesn't work anymore. Ask the admin for a new one." };
    return await act(admin, me);
  } catch (e) {
    logError(e);
    return { error: FAIL };
  }
}

// Free storage is 1 GB: one account's trips (the trips it's admin of) keep at most this many images, so ≤ 300 MB.
const MAX_IMAGES = 300;

/** QR codes and receipts across every trip run by this trip's admin. */
async function imagesOfAdmin(admin: Admin, tripId: string) {
  const owner = await admin.from("trip_access").select("user_id").eq("trip_id", tripId).eq("role", "admin").maybeSingle();
  if (owner.error) throw owner.error;
  let trips = [tripId];
  if (owner.data) {
    const all = await admin.from("trip_access").select("trip_id").eq("user_id", owner.data.user_id).eq("role", "admin");
    if (all.error) throw all.error;
    trips = all.data.map((t) => t.trip_id);
  }
  const [qrs, receipts] = await Promise.all([
    admin.from("members").select("qrs").in("trip_id", trips),
    admin.from("payments").select("id", { count: "exact", head: true }).in("trip_id", trips).not("receipt_path", "is", null),
  ]);
  if (qrs.error) throw qrs.error;
  if (receipts.error) throw receipts.error;
  return qrs.data.reduce((n, m) => n + (m.qrs as unknown[]).length, 0) + (receipts.count ?? 0);
}

async function upload(admin: Admin, folder: string, file: unknown): Promise<{ path: string } | { error: string }> {
  if (!(file instanceof File)) return { error: "Pick an image" };
  const tripId = folder.split("/")[0];
  if ((await imagesOfAdmin(admin, tripId)) >= MAX_IMAGES) {
    return { error: "This trip's admin has too many images saved across their trips. Ask them to delete an old trip." };
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  const ok = checkImage(file.name, bytes);
  if ("error" in ok) return ok;
  const path = `${folder}/${crypto.randomUUID()}.${ok.ext}`; // our name, never the sender's
  const { error } = await admin.storage.from("pay").upload(path, bytes, { contentType: ok.contentType });
  if (error) throw error;
  return { path };
}

/** The page ran in a browser (link previews in chat apps don't run it, so they don't count as opening). */
export async function markOpened(token: string): Promise<Result> {
  return asMember(token, async (admin, me) => {
    if (!me.opened_at) await admin.from("member_links").update({ opened_at: new Date().toISOString() }).eq("member_id", me.member.id);
    return {};
  });
}

export async function setGcash(token: string, input: string): Promise<Result> {
  return asMember(token, async (admin, me) => {
    const gcash = String(input ?? "").trim() ? normalizeGcash(String(input)) : null;
    if (String(input ?? "").trim() && !gcash) return { error: "Enter an 11-digit number like 0917 123 4567" };
    const { error } = await admin.from("members").update({ gcash }).eq("id", me.member.id);
    if (error) throw error;
    return {};
  });
}

export async function addQr(token: string, form: FormData): Promise<Result> {
  return asMember(token, async (admin, me) => {
    const label = String(form.get("label") ?? "").trim();
    if (!/^[\p{L}\p{N} .&'-]{1,20}$/u.test(label)) return { error: "Name it in up to 20 letters, like GCash or BPI" };
    if (me.member.qrs.length >= 4) return { error: "Up to 4 QR codes. Remove one first." };
    const up = await upload(admin, `${me.trip_id}/${me.member.id}`, form.get("file"));
    if ("error" in up) return up;
    const qrs: Qr[] = [...me.member.qrs, { label, path: up.path }];
    const { error } = await admin.from("members").update({ qrs }).eq("id", me.member.id);
    if (error) throw error;
    return {};
  });
}

export async function removeQr(token: string, path: string): Promise<Result> {
  return asMember(token, async (admin, me) => {
    if (!me.member.qrs.some((q) => q.path === path)) return {}; // not theirs, or already gone
    const { error } = await admin.from("members").update({ qrs: me.member.qrs.filter((q) => q.path !== path) }).eq("id", me.member.id);
    if (error) throw error;
    await admin.storage.from("pay").remove([path]);
    return {};
  });
}

/** Adds "me paid <to> <amount> (time)" to the notes, with an optional receipt. */
export async function markPaid(token: string, form: FormData): Promise<Result> {
  return asMember(token, async (admin, me) => {
    const amount = parsePesos(String(form.get("amount") ?? ""));
    if (!amount) return { error: "Enter the amount you paid, like 2739" };
    const { data: to } = await admin
      .from("members")
      .select("id, name")
      .eq("trip_id", me.trip_id)
      .eq("name", String(form.get("to") ?? ""))
      .maybeSingle();
    if (!to || to.id === me.member.id) return { error: "Pick who you paid" };
    // A leaked link can't flood the notes or Storage: up to 10 payments an hour per person (checked before the upload).
    const hourAgo = new Date(Date.now() - 3600_000).toISOString();
    const recent = await admin.from("payments").select("id", { count: "exact", head: true }).eq("payer_id", me.member.id).gt("created_at", hourAgo);
    if (recent.error) throw recent.error;
    if ((recent.count ?? 0) >= 10) return { error: "That's a lot of payments for one hour. Try again later." };
    // Lines can be deleted from the notes but payment records stay: 500 per trip (the database checks it too).
    const all = await admin.from("payments").select("id", { count: "exact", head: true }).eq("trip_id", me.trip_id);
    if (all.error) throw all.error;
    if ((all.count ?? 0) >= 500) return { error: "This trip has 500 payments marked, the most it can hold." };
    const file = form.get("receipt");
    let receipt: string | null = null;
    if (file instanceof File && file.size) {
      const up = await upload(admin, `${me.trip_id}/receipts`, file);
      if ("error" in up) return up;
      receipt = up.path;
    }
    const line = paymentLine(me.member.name, to.name, amount, new Date());
    await changeNotes(admin, me.trip_id, (text) => text.insert(text.length, appendText(text.toString(), line)));
    const { error } = await admin
      .from("payments")
      .insert({ trip_id: me.trip_id, line, payer_id: me.member.id, payee_id: to.id, amount, receipt_path: receipt });
    if (error) throw error;
    return {};
  });
}

/** Only the person who was paid can confirm, or say it never arrived (which takes the line out of the notes). */
async function myIncoming(admin: Admin, me: { trip_id: string; member: { id: string } }, id: string) {
  const { data } = await admin
    .from("payments")
    .select("id, line, receipt_path")
    .eq("id", id)
    .eq("trip_id", me.trip_id)
    .eq("payee_id", me.member.id)
    .maybeSingle();
  return data;
}

export async function confirmPayment(token: string, id: string): Promise<Result> {
  return asMember(token, async (admin, me) => {
    if (!/^[0-9a-f-]{36}$/.test(String(id)) || !(await myIncoming(admin, me, id))) return { error: "That payment is gone" };
    const { error } = await admin.from("payments").update({ confirmed_at: new Date().toISOString() }).eq("id", id);
    if (error) throw error;
    return {};
  });
}

export async function notReceived(token: string, id: string): Promise<Result> {
  return asMember(token, async (admin, me) => {
    const p = /^[0-9a-f-]{36}$/.test(String(id)) ? await myIncoming(admin, me, id) : null;
    if (!p) return { error: "That payment is gone" };
    await changeNotes(admin, me.trip_id, (text) => {
      const r = lineRange(text.toString(), p.line);
      if (r) text.delete(r[0], r[1] - r[0]); // already edited away: nothing to take out
    });
    const { error } = await admin.from("payments").delete().eq("id", id);
    if (error) throw error;
    if (p.receipt_path) await admin.storage.from("pay").remove([p.receipt_path]);
    return {};
  });
}
