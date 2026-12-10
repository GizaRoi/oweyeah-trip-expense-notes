// A personal link's preview never names the person or what they owe: group chats get screenshotted.
import { connection } from "next/server";
import { OG_SIZE, ogCard } from "@/app/og";
import { createAdminClient } from "@/lib/supabase/admin";
import { memberByToken } from "@/app/pay/server";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "Your OweYeah link";

export default async function Image({ params }: { params: Promise<{ token: string }> }) {
  await connection();
  const admin = createAdminClient();
  const me = admin ? await memberByToken(admin, (await params).token).catch(() => null) : null;
  const trip = me && admin ? (await admin.from("trips").select("title").eq("id", me.trip_id).maybeSingle()).data : null;
  return ogCard("Your OweYeah link", trip ? trip.title : "This link doesn't work anymore");
}
