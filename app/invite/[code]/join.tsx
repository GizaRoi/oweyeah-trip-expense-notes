"use client";
// Uses up the invite on open (no button: chat apps' link previews don't log in, so they can't use it up).
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { PickMe } from "@/app/trips/[id]/pick-me";
import { createClient } from "@/lib/supabase/client";

type Trip = { id: string; title: string; members: { id: string; name: string; user_id: string | null }[] };

export function Join({ code, me }: { code: string; me: string }) {
  const router = useRouter();
  const [trip, setTrip] = useState<Trip | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const supabase = createClient();
    (async () => {
      // Safe to run twice (React dev mode): someone who already has access just gets the trip back.
      const { data: id, error } = await supabase.rpc("accept_invite", { p_code: code });
      if (error) return setError(error.message);
      const { data } = await supabase.from("trips").select("id, title, members(id, name, user_id)").eq("id", id).single();
      const open = data?.members.filter((m) => !m.user_id) ?? [];
      if (!data || data.members.some((m) => m.user_id === me) || !open.length) return router.replace(`/trips/${id}`);
      setTrip({ ...data, members: open });
    })();
  }, [code, me, router]);

  if (error)
    return (
      <>
        <h1 className="text-xl font-semibold">{error}</h1>
        <Link href="/trips" className="pill grid h-12 place-items-center">
          Go to my trips
        </Link>
      </>
    );
  if (!trip) return <p className="text-muted">Joining…</p>;
  const go = () => router.replace(`/trips/${trip.id}`);
  return (
    <>
      <h1 className="text-xl font-semibold">You joined {trip.title}</h1>
      <PickMe tripId={trip.id} members={trip.members} onDone={go} />
      <button type="button" onClick={go} className="pill mt-auto h-12 w-full">
        Skip, I&apos;m not on the list
      </button>
    </>
  );
}
