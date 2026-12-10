// What a shared public link shows in a chat preview: the trip title, total, people and transfers. Anyone with the
// link sees all of that on the page anyway.
import { loadDoc } from "@/app/pay/server";
import { parseNotes } from "@/lib/parse";
import { peso, summarize } from "@/lib/settle";
import { createAdminClient } from "@/lib/supabase/admin";

const TOKEN = /^[0-9a-f]{64}$/;

export async function publicPreview(token: string) {
  const admin = createAdminClient();
  if (!admin || !TOKEN.test(token)) return null;
  const { data: trip } = await admin.from("trips").select("id, title").eq("share_token", token).maybeSingle();
  if (!trip) return null;
  const [{ data: members }, doc] = await Promise.all([admin.from("members").select("name, aliases").eq("trip_id", trip.id).order("position"), loadDoc(admin, trip.id)]);
  const list = members ?? [];
  const expenses = parseNotes(doc.getText("notes").toString(), list).flatMap((e) => (e.type === "expense" ? [e.expense] : []));
  const s = summarize(expenses, list.map((m) => m.name));
  const t = s.transfers.length;
  return {
    title: trip.title,
    line: `${peso(s.total)} · ${list.length} people · ${t ? `${t} ${t === 1 ? "transfer" : "transfers"}` : "everyone's even"}`,
  };
}
