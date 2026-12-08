import { notFound } from "next/navigation";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { Notepad } from "./notepad";

export default function Trip(props: PageProps<"/trips/[id]">) {
  return (
    <Suspense fallback={<p className="px-4 pt-6 text-muted">Loading…</p>}>
      <TripView params={props.params} />
    </Suspense>
  );
}

async function TripView({ params }: { params: PageProps<"/trips/[id]">["params"] }) {
  const { id } = await params;
  const supabase = await createClient();
  const [{ data: trip }, { data: auth }] = await Promise.all([
    supabase
      .from("trips")
      .select("title, members(name, aliases, user_id, position)")
      .eq("id", id)
      .order("position", { referencedTable: "members" })
      .maybeSingle(),
    supabase.auth.getClaims(),
  ]);
  if (!trip) notFound(); // also when it isn't yours: RLS hides it

  const me = trip.members.find((m) => m.user_id && m.user_id === auth?.claims.sub)?.name ?? null;
  return (
    <Notepad
      tripId={id}
      title={trip.title}
      members={trip.members.map((m) => ({ name: m.name, aliases: m.aliases }))}
      me={me}
    />
  );
}
