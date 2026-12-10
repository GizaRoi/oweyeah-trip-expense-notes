import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { CancelInvite, InviteLink, Remove, PickMeHere } from "./actions";
import { TripSection } from "../archive";
import { PublicLink } from "../share";
import { Links } from "./links";
import { Members } from "./members-ui";

// Who can open the trip. The admin invites and removes collaborators; anyone not linked yet can pick who they are.
export default function People(props: PageProps<"/trips/[id]/people">) {
  return (
    <Suspense fallback={<p className="px-4 pt-6 text-muted">Loading…</p>}>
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

  return (
    <div className="frame flex flex-1 flex-col">
      <header className="flex items-center gap-2 px-4 pt-4">
        <Link href={`/trips/${id}`} aria-label="Back to the notes" className="pill grid size-11 shrink-0 place-items-center">
          ←
        </Link>
        <h1 className="min-w-0 flex-1 truncate text-xl font-semibold">People · {trip.title}</h1>
      </header>

      <main className="flex flex-col gap-8 px-4 pt-6 pb-28">
        {!nameOf(uid ?? "") && open.length > 0 && <PickMeHere tripId={id} members={open} />}

        <Members tripId={id} members={trip.members} admin={admin} archived={!!trip.archived_at} />

        {admin && <PublicLink tripId={id} token={trip.share_token} />}

        {links.length > 0 && (
          <Links title={trip.title} links={links} loggedIn={trip.members.filter((m) => m.user_id).map((m) => m.id)} />
        )}

        <section className="flex flex-col gap-2">
          <h2 className="text-sm text-muted">Can edit the notes</h2>
          <ul className="flex flex-col">
            {people.map((p) => (
              <li key={p.user_id} className="flex min-h-12 items-center gap-2">
                <span className="flex-1">
                  {nameOf(p.user_id) ?? <span className="text-muted">Hasn&apos;t picked a name</span>}
                  {p.user_id === uid && <span className="text-muted"> (you)</span>}
                  {p.role === "admin" && <span className="text-muted"> · admin</span>}
                </span>
                {admin && p.role === "collaborator" && <Remove tripId={id} user={p.user_id} name={nameOf(p.user_id) ?? "this person"} />}
              </li>
            ))}
          </ul>
          <p className="text-sm text-muted">Everyone else sees the trip through their personal link.</p>
        </section>

        {pending.length > 0 && (
          <section className="flex flex-col gap-2">
            <h2 className="text-sm text-muted">Invited, not joined yet</h2>
            <ul className="flex flex-col">
              {pending.map((p) => (
                <li key={p.code} className="flex min-h-12 items-center gap-2">
                  <span className="flex-1">
                    {p.member_name ?? <span className="text-muted">Someone not on the list</span>}
                    <span className="text-muted"> · works until {until(p.expires_at)}</span>
                  </span>
                  <CancelInvite code={p.code} name={p.member_name ?? "this person"} />
                </li>
              ))}
            </ul>
          </section>
        )}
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
