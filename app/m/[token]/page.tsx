import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { loadDoc, memberByToken, settleData, type PayMember } from "@/app/pay/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { io } from "next/cache";
import { Viewer } from "./viewer";
import { SummarySkeleton } from "@/app/skeletons";

// A member's personal link: no login, the token is the key. Keep it out of search engines and other sites' logs.
// The chat preview: the trip's title only, never the person's name or what they owe. The picture is opengraph-image.tsx.
export async function generateMetadata(props: PageProps<"/m/[token]">): Promise<Metadata> {
  const admin = createAdminClient();
  const { token } = await props.params;
  const me = admin ? await memberByToken(admin, token).catch(() => null) : null;
  const trip = me && admin ? (await admin.from("trips").select("title").eq("id", me.trip_id).maybeSingle()).data : null;
  const title = trip ? `Your link for ${trip.title}` : "OweYeah";
  return { title, openGraph: { title, type: "website", siteName: "OweYeah", url: `/m/${token}`, description: "What you owe on this trip, and how to pay." }, robots: { index: false, follow: false }, referrer: "no-referrer" };
}

export default function Personal(props: PageProps<"/m/[token]">) {
  return (
    <Suspense fallback={<div className="px-4 pt-6"><SummarySkeleton /></div>}>
      <PersonalView params={props.params} />
    </Suspense>
  );
}

async function PersonalView({ params }: { params: PageProps<"/m/[token]">["params"] }) {
  const { token } = await params;
  await io(); // live data, per request
  const admin = createAdminClient();
  const me = admin ? await memberByToken(admin, token) : null;
  if (!admin || !me)
    return (
      <div className="frame flex flex-1 flex-col justify-center gap-4 px-6 text-center">
        <h1 className="text-xl font-semibold">This link doesn&apos;t work anymore</h1>
        <p className="text-muted">Ask the trip&apos;s admin to send you a new one.</p>
        <Link href="/" className="pill mx-auto grid h-12 w-full max-w-md place-items-center">
          Go to OweYeah
        </Link>
      </div>
    );

  const [{ data: trip }, { data: members }, doc] = await Promise.all([
    admin.from("trips").select("title, share_token").eq("id", me.trip_id).single(),
    admin.from("members").select("id, name, aliases, gcash, qrs, position").eq("trip_id", me.trip_id).order("position").returns<PayMember[]>(),
    loadDoc(admin, me.trip_id),
  ]);
  const list = members ?? [];
  const pay = await settleData(admin, me.trip_id, list);
  return (
    <Viewer
      token={token}
      tripId={me.trip_id}
      shareToken={trip?.share_token ?? null}
      title={trip?.title ?? ""}
      me={me.member.name}
      firstOpen={!me.opened_at}
      text={doc.getText("notes").toString()}
      members={list.map((m) => ({ name: m.name, aliases: m.aliases }))}
      details={pay.details}
      payments={pay.payments}
    />
  );
}
