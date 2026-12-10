import { notFound } from "next/navigation";
import { Suspense } from "react";
import { settleData, type PayMember } from "@/app/pay/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { Notepad } from "./notepad";
import { TripSkeleton } from "@/app/skeletons";

export default function Trip(props: PageProps<"/trips/[id]">) {
  return (
    <Suspense fallback={<TripSkeleton />}>
      <TripView params={props.params} />
    </Suspense>
  );
}

async function TripView({ params }: { params: PageProps<"/trips/[id]">["params"] }) {
  const { id } = await params;
  const supabase = await createClient();
  const [{ data: trip }, { data: auth }, { data: token }] = await Promise.all([
    supabase
      .from("trips")
      .select("title, share_token, archived_at, members(id, name, aliases, user_id, position, gcash, qrs), trip_access(user_id, role)")
      .eq("id", id)
      .order("position", { referencedTable: "members" })
      .maybeSingle(),
    supabase.auth.getClaims(),
    supabase.rpc("my_member_link", { p_trip: id }), // your own personal link, if you picked who you are
  ]);
  if (!trip) notFound(); // also when it isn't yours: RLS hides it

  const uid = auth?.claims.sub;
  const me = trip.members.find((m) => m.user_id && m.user_id === uid)?.name ?? null;
  const admin = trip.trip_access.some((a) => a.user_id === uid && a.role === "admin");
  // Signing image URLs needs the service role; RLS already checked that you can open this trip.
  const service = createAdminClient();
  // Both at once: neither needs the other.
  const [pay, links] = await Promise.all([
    service ? settleData(service, id, trip.members as PayMember[]) : null,
    admin ? supabase.rpc("member_links_admin", { p_trip: id }) : null,
  ]);
  const unopened =
    (links?.data as { member_id: string; opened_at: string | null }[] | null | undefined)?.filter(
      (l) => !l.opened_at && !trip.members.some((m) => m.id === l.member_id && m.user_id), // logged-in members need no link
    ).length ?? 0;
  return (
    <Notepad
      tripId={id}
      title={trip.title}
      members={trip.members.map((m) => ({ name: m.name, aliases: m.aliases }))}
      me={me}
      pay={pay && { token: (token as string | null) ?? null, ...pay }}
      unopened={unopened}
      share={{ token: trip.share_token, admin }}
      archived={!!trip.archived_at}
    />
  );
}
