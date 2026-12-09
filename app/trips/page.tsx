import Link from "next/link";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { SignOutButton } from "./sign-out-button";

async function TripList() {
  const supabase = await createClient();
  const { data: trips, error } = await supabase
    .from("trips")
    .select("id, title, updated_at, members(count)")
    .order("updated_at", { ascending: false });

  return (
    <>
      {error && <p className="text-warn">Couldn&apos;t load your trips. Reload to try again.</p>}
      {trips?.length === 0 && (
        <div className="col-span-full flex flex-1 flex-col items-center justify-center gap-1 text-center">
          <p className="text-lg font-medium">No trips yet</p>
          <p className="text-muted">Start one and add who&apos;s going.</p>
        </div>
      )}
      {trips?.map((t) => (
        <Link key={t.id} href={`/trips/${t.id}`} className="flex flex-col gap-1 rounded-2xl bg-white p-4 shadow-sm">
          <span className="font-medium">{t.title}</span>
          <span className="text-sm text-muted">
            {t.members[0]?.count ?? 0} people · edited{" "}
            {new Date(t.updated_at).toLocaleDateString("en-PH", { month: "short", day: "numeric" })}
          </span>
        </Link>
      ))}
    </>
  );
}

// Flow 5, basic version: your trips, newest edit first. Nets, archive tabs and the rest come in Phase 8.
export default function Trips() {
  return (
    // Desktop: cards in two columns inside the 60% frame.
    <div className="frame flex flex-1 flex-col">
      <header className="flex items-center justify-between px-4 pt-4">
        <h1 className="text-2xl font-semibold">Trips</h1>
        <SignOutButton />
      </header>

      <main className="flex flex-1 flex-col gap-3 px-4 pt-6 pb-28 md:landscape:grid md:landscape:grid-cols-2 md:landscape:content-start">
        <Suspense fallback={<p className="text-muted">Loading…</p>}>
          <TripList />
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
