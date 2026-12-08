import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";

// Placeholder until the notepad (Phase 3): proves the trip saved and who's in it.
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
  const { data: trip } = await supabase
    .from("trips")
    .select("title, members(name, user_id, position)")
    .eq("id", id)
    .order("position", { referencedTable: "members" })
    .maybeSingle();
  if (!trip) notFound(); // also when it isn't yours: RLS hides it

  return (
    <div className="frame flex flex-1 flex-col">
      <header className="flex items-center gap-2 px-4 pt-4">
        <Link href="/trips" aria-label="Back to trips" className="pill grid size-11 place-items-center">
          ←
        </Link>
        <h1 className="text-xl font-semibold">{trip.title}</h1>
      </header>
      <main className="flex flex-col gap-4 px-4 pt-6">
        <p className="text-muted">The notepad comes next. For now, here&apos;s who&apos;s in this trip:</p>
        <ul className="flex flex-wrap gap-2">
          {trip.members.map((m) => (
            <li key={m.name} className="pill px-4 py-2">
              {m.name}
              {m.user_id && <span className="text-muted"> (you)</span>}
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
