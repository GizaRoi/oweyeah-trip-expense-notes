import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { Suspense } from "react";
import { loadDoc, settleData, type PayMember } from "@/app/pay/server";
import { Summary } from "@/app/trips/[id]/summary";
import { parseNotes, type Entry } from "@/lib/parse";
import { createAdminClient } from "@/lib/supabase/admin";
import { SummarySkeleton } from "@/app/skeletons";

// The trip's public link: the summary, read-only, no login. Keep it out of search engines and other sites' logs.
const TOKEN = /^[0-9a-f]{64}$/;

// The chat preview's title; the picture is opengraph-image.tsx.
export async function generateMetadata(props: PageProps<"/s/[token]">): Promise<Metadata> {
  const { token } = await props.params;
  const admin = createAdminClient();
  const trip = admin && TOKEN.test(token) ? (await admin.from("trips").select("title").eq("share_token", token).maybeSingle()).data : null;
  const title = trip ? `${trip.title} · who owes who` : "OweYeah";
  return { title, openGraph: { title, type: "website", siteName: "OweYeah", url: `/s/${token}`, description: "Who owes who on this trip, and how to pay." }, robots: { index: false, follow: false }, referrer: "no-referrer" };
}

export default function Public(props: PageProps<"/s/[token]">) {
  return (
    <Suspense fallback={<div className="px-4 pt-6"><SummarySkeleton /></div>}>
      <PublicView params={props.params} />
    </Suspense>
  );
}

async function PublicView({ params }: { params: PageProps<"/s/[token]">["params"] }) {
  const { token } = await params;
  await io(); // live data, per request
  const admin = createAdminClient();
  // The token is the only check: the service role reads just this one trip.
  const found = admin && TOKEN.test(token) ? await admin.from("trips").select("id, title, updated_at").eq("share_token", token).maybeSingle() : null;
  if (found?.error) throw found.error; // a database failure is not "this link doesn't work"
  const trip = found?.data;
  if (!admin || !trip)
    return (
      <div className="frame flex flex-1 flex-col justify-center gap-4 px-6 text-center">
        <h1 className="text-xl font-semibold">This link doesn&apos;t work anymore</h1>
        <p className="text-muted">Ask the trip&apos;s admin for the new one.</p>
        <Link href="/" className="pill mx-auto grid h-12 w-full max-w-md place-items-center">
          Go to OweYeah
        </Link>
      </div>
    );

  const [{ data: members }, doc] = await Promise.all([
    admin.from("members").select("id, name, aliases, gcash, qrs, position").eq("trip_id", trip.id).order("position").returns<PayMember[]>(),
    loadDoc(admin, trip.id),
  ]);
  const list = members ?? [];
  const pay = await settleData(admin, trip.id, list);
  // No notes on the public page: only expense lines go to the browser, and "not counted" lines without their text.
  const entries = parseNotes(doc.getText("notes").toString(), list).flatMap((e): Entry[] =>
    e.type === "expense" ? [e] : e.type === "error" ? [{ ...e, text: "", error: "", unknown: undefined }] : [],
  );
  return (
    <div className="appear frame flex flex-1 flex-col gap-8 px-4 pt-6 pb-16">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold break-words">{trip.title}</h1>
        <p className="text-sm text-muted">Updated {ago(new Date(trip.updated_at))}</p>
      </header>
      <Summary
        entries={entries}
        members={list.map((m) => m.name)}
        me={null}
        // Receipts stay private: they can show account names and numbers.
        pay={{ token: null, details: pay.details, payments: pay.payments.map((p) => ({ ...p, receipt: null })) }}
      />
      <footer className="text-center text-sm text-muted">
        Made with{" "}
        <Link href="/" className="text-accent underline">
          OweYeah
        </Link>
        , split your next trip
      </footer>
    </div>
  );
}

function ago(at: Date) {
  const min = Math.max(0, Math.round((Date.now() - at.getTime()) / 60000));
  if (min < 1) return "just now";
  if (min < 60) return `${min} min ago`;
  if (min < 60 * 24) return `${Math.round(min / 60)} h ago`;
  const days = Math.round(min / 60 / 24);
  return `${days} ${days === 1 ? "day" : "days"} ago`;
}
