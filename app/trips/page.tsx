import Link from "next/link";
import { Suspense } from "react";
import { loadDoc } from "@/app/pay/server";
import type { Admin } from "@/lib/supabase/admin";
import { parseNotes } from "@/lib/parse";
import { peso, summarize } from "@/lib/settle";
import { createClient } from "@/lib/supabase/server";
import { CardsSkeleton } from "@/app/skeletons";

/** Your net on a trip, from its notes: what the card says. */
function netText(net: number) {
  if (Math.abs(net) < 100) return "Settled"; // under ₱1 counts as settled
  return net < 0 ? `You owe ${peso(-net)}` : `You get ${peso(net)}`;
}

async function TripList({ archived }: { archived: boolean }) {
  const supabase = await createClient();
  const query = supabase.from("trips").select("id, title, updated_at, members(name, aliases, user_id, position)");
  const [{ data: trips, error }, { data: auth }] = await Promise.all([
    (archived ? query.not("archived_at", "is", null) : query.is("archived_at", null))
      .order("updated_at", { ascending: false })
      .order("position", { referencedTable: "members" }),
    supabase.auth.getClaims(),
  ]);
  const uid = auth?.claims.sub;
  const shown = trips ?? [];
  // shortcut: reads every trip's notes on each visit (RLS client: only trips you can open); fine for a handful, cache per trip if lists get long.
  const nets = await Promise.all(
    shown.map(async (t) => {
      const me = t.members.find((m) => m.user_id && m.user_id === uid);
      if (!me) return null;
      try {
        const doc = await loadDoc(supabase as unknown as Admin, t.id);
        const expenses = parseNotes(doc.getText("notes").toString(), t.members).flatMap((e) => (e.type === "expense" ? [e.expense] : []));
        // From the whole-peso transfers, so the card matches Settle up (balances are rounded there).
        const { transfers } = summarize(expenses, t.members.map((m) => m.name));
        return transfers.reduce((n, x) => n + (x.to === me.name ? x.amount : x.from === me.name ? -x.amount : 0), 0);
      } catch {
        return null; // the card still shows, without the net
      }
    }),
  );

  return (
    <>
      {error && <p className="text-warn">Couldn&apos;t load your trips. Reload to try again.</p>}
      {!error && shown.length === 0 && (
        <div className="col-span-full flex flex-1 flex-col items-center justify-center gap-1 text-center">
          {archived ? (
            <>
              <p className="text-lg font-medium">No archived trips</p>
              <p className="text-muted">Archive a trip from its Manage page once it&apos;s done.</p>
            </>
          ) : (
            <>
              <p className="text-lg font-medium">No trips yet</p>
              <p className="text-muted">Start one and add who&apos;s going.</p>
            </>
          )}
        </div>
      )}
      {shown.map((t, i) => (
        <Link key={t.id} href={`/trips/${t.id}`} className="rise flex flex-col gap-1 rounded-2xl bg-surface p-4 shadow-sm">
          <span className="flex items-baseline justify-between gap-2">
            <span className="min-w-0 truncate font-medium">{t.title}</span>
            {nets[i] !== null && (
              <span className={`shrink-0 text-sm tabular-nums ${Math.abs(nets[i]!) < 100 ? "text-muted" : nets[i]! < 0 ? "text-warn" : "text-accent"}`}>
                {netText(nets[i]!)}
              </span>
            )}
          </span>
          <span className="text-sm text-muted">
            {t.members.length} people · edited {new Date(t.updated_at).toLocaleDateString("en-PH", { month: "short", day: "numeric", timeZone: "Asia/Manila" })}
          </span>
        </Link>
      ))}
    </>
  );
}

async function Tabs({ searchParams }: { searchParams: PageProps<"/trips">["searchParams"] }) {
  const archived = (await searchParams).tab === "archived";
  const tab = (on: boolean) => `grid h-11 place-items-center rounded-full px-4 text-sm ${on ? "bg-foreground text-background" : "pill"}`;
  return (
    <>
      <nav className="col-span-full flex gap-2" aria-label="Trips">
        <Link href="/trips" aria-current={!archived ? "page" : undefined} className={tab(!archived)}>
          Active
        </Link>
        <Link href="/trips?tab=archived" aria-current={archived ? "page" : undefined} className={tab(archived)}>
          Archived
        </Link>
      </nav>
      <Suspense fallback={<CardsSkeleton />}>
        <TripList archived={archived} />
      </Suspense>
    </>
  );
}

// Flow 5: your trips, newest edit first, with what you owe or get on each. Active and Archived tabs.
export default function Trips(props: PageProps<"/trips">) {
  return (
    // Desktop: cards in two columns inside the 60% frame.
    <div className="frame flex flex-1 flex-col">
      <header className="flex items-center justify-between px-4 pt-4">
        <h1 className="text-2xl font-semibold">Trips</h1>
        <div className="flex gap-2">
          <Link href="/guide" aria-label="How OweYeah works" className="pill grid size-11 place-items-center font-medium">
            ?
          </Link>
          <Link href="/settings" className="pill grid h-11 place-items-center px-4 text-sm">
            Settings
          </Link>
        </div>
      </header>

      <main className="flex flex-1 flex-col gap-3 px-4 pt-6 pb-28 md:landscape:grid md:landscape:grid-cols-2 md:landscape:content-start">
        <Suspense fallback={<CardsSkeleton />}>
          <Tabs searchParams={props.searchParams} />
        </Suspense>
      </main>

      <div className="frame fixed inset-x-0 bottom-0 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <Link
          href="/trips/new"
          className="mx-auto flex h-12 w-full max-w-md items-center justify-center rounded-full bg-foreground font-medium text-background"
        >
          New trip
        </Link>
      </div>
    </div>
  );
}
