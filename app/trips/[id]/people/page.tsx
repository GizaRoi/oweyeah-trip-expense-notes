import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { CancelInvite, InviteLink, Remove, PickMeHere } from "./actions";
import { TripSection } from "../archive";
import { PublicLink } from "../share";
import { PeopleList, type Person } from "./people-list";
import { PeopleSkeleton } from "@/app/skeletons";
import { BackIcon } from "@/app/back-icon";

// Who can open the trip. The admin invites and removes collaborators; anyone not linked yet can pick who they are.
export default function People(props: PageProps<"/trips/[id]/people">) {
  return (
    <Suspense fallback={<PeopleSkeleton />}>
      <PeopleView params={props.params} />
    </Suspense>
  );
}

async function PeopleView({ params }: { params: PageProps<"/trips/[id]/people">["params"] }) {
  const { id } = await params;
  const supabase = await createClient();
  const [{ data: trip }, { data: auth }] = await Promise.all([
    supabase
      .from("trips")
      .select("title, share_token, archived_at, members(id, name, aliases, user_id, position), trip_access(user_id, role)")
      .eq("id", id)
      .order("position", { referencedTable: "members" })
      .maybeSingle(),
    supabase.auth.getClaims(),
  ]);
  if (!trip) notFound();

  const uid = auth?.claims.sub;
  const admin = trip.trip_access.some((a) => a.user_id === uid && a.role === "admin");
  const nameOf = (user: string) => trip.members.find((m) => m.user_id === user)?.name;
  const open = trip.members.filter((m) => !m.user_id);
  // Admin first.
  const people = [...trip.trip_access].sort((a, b) => (a.role === "admin" ? -1 : b.role === "admin" ? 1 : 0));
  type Pending = { code: string; member_name: string | null; expires_at: string };
  const pending: Pending[] = admin ? ((await supabase.rpc("pending_invites", { p_trip: id })).data ?? []) : [];
  type MemberLink = { member_id: string; name: string; token: string; opened_at: string | null };
  const links: MemberLink[] = admin ? ((await supabase.rpc("member_links_admin", { p_trip: id })).data ?? []) : [];
  // Manila time: the server runs in UTC, which can be a day off for people in the PH.
  const until = (at: string) => new Date(at).toLocaleDateString("en-PH", { month: "short", day: "numeric", timeZone: "Asia/Manila" });
  const list: Person[] = trip.members.map((m) => {
    const link = links.find((l) => l.member_id === m.id);
    const invite = pending.find((p) => p.member_name === m.name);
    return {
      id: m.id,
      name: m.name,
      aliases: m.aliases,
      you: !!uid && m.user_id === uid,
      account: m.user_id,
      role: trip.trip_access.find((a) => a.user_id === m.user_id)?.role ?? null,
      link: link ? { token: link.token, opened: !!link.opened_at } : null,
      invite: invite && !m.user_id ? { code: invite.code, until: until(invite.expires_at) } : null,
    };
  });
  // Edge cases the list can't show: an editor who hasn't picked a name yet, and invites for someone not on the list.
  const unnamed = people.filter((p) => !nameOf(p.user_id));
  const otherInvites = pending.filter((p) => !trip.members.some((m) => m.name === p.member_name));

  return (
    <div className="appear frame flex flex-1 flex-col">
      <header className="flex items-center gap-2 px-4 pt-4">
        <Link href={`/trips/${id}`} aria-label="Back to the notes" className="pill grid size-11 shrink-0 place-items-center">
          <BackIcon />
        </Link>
        <h1 className="min-w-0 flex-1 truncate text-xl font-semibold">Manage · {trip.title}</h1>
      </header>

      <main className="flex flex-col gap-8 px-4 pt-6 pb-28">
        {!nameOf(uid ?? "") && open.length > 0 && <PickMeHere tripId={id} members={open} />}

        <PeopleList tripId={id} title={trip.title} people={list} admin={admin} archived={!!trip.archived_at} />

        {(unnamed.length > 0 || otherInvites.length > 0) && (
          <section className="flex flex-col gap-2">
            <h2 className="text-sm text-muted">Not in the notes yet</h2>
            <ul className="flex flex-col divide-y divide-field rounded-2xl bg-surface shadow-sm">
              {unnamed.map((p) => (
                <li key={p.user_id} className="flex min-h-14 items-center gap-2 py-2 pr-2 pl-4">
                  <span className="flex-1 text-muted">Can edit, hasn&apos;t picked a name</span>
                  {admin && p.role === "collaborator" && <Remove tripId={id} user={p.user_id} name="this person" />}
                </li>
              ))}
              {otherInvites.map((p) => (
                <li key={p.code} className="flex min-h-14 items-center gap-2 py-2 pr-2 pl-4">
                  <span className="flex-1">
                    {p.member_name ?? "Someone not on the list"}
                    <span className="block text-sm text-muted">invited to edit until {until(p.expires_at)}</span>
                  </span>
                  <CancelInvite code={p.code} name={p.member_name ?? "this person"} />
                </li>
              ))}
            </ul>
          </section>
        )}

        {admin && <PublicLink tripId={id} token={trip.share_token} />}
        <TripSection tripId={id} title={trip.title} admin={admin} archived={!!trip.archived_at} />
      </main>

      {admin && (
        <div className="frame fixed inset-x-0 bottom-0 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <InviteLink tripId={id} members={open} />
        </div>
      )}
    </div>
  );
}
