"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { PickMe } from "../pick-me";

/** Makes a single-use link (7 days) and opens the share sheet, or copies it where there's none. */
export function InviteLink({ tripId }: { tripId: string }) {
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function invite() {
    setBusy(true);
    const { data, error } = await createClient().rpc("create_invite", { p_trip: tripId });
    setBusy(false);
    if (error) return setMsg(error.message);
    const url = `${location.origin}/invite/${data}`;
    const text = "Join our trip notes on OweYeah";
    try {
      if (navigator.share) await navigator.share({ text, url });
      else {
        await navigator.clipboard.writeText(url);
        setMsg("Link copied. It works once, for 7 days.");
      }
    } catch {
      setMsg(url); // share closed or clipboard blocked: show it to copy by hand
    }
  }

  return (
    <div className="flex flex-col gap-2">
      {msg && (
        <p role="status" className="text-center text-sm break-all text-muted select-all">
          {msg}
        </p>
      )}
      <button
        type="button"
        onClick={invite}
        disabled={busy}
        className="h-12 w-full rounded-full bg-foreground font-medium text-background disabled:opacity-50"
      >
        Invite someone to edit
      </button>
    </div>
  );
}

export function Remove({ tripId, user, name }: { tripId: string; user: string; name: string }) {
  const router = useRouter();
  const [error, setError] = useState("");

  async function remove() {
    if (!confirm(`Remove ${name}? They won't be able to open or edit the trip.`)) return;
    const { error } = await createClient().rpc("remove_collaborator", { p_trip: tripId, p_user: user });
    if (error) return setError(error.message);
    router.refresh();
  }

  return (
    <>
      {error && <span className="text-sm text-warn">{error}</span>}
      <button type="button" onClick={remove} className="pill h-11 px-4 text-sm">
        Remove
      </button>
    </>
  );
}

export function PickMeHere({ tripId, members }: { tripId: string; members: { id: string; name: string }[] }) {
  const router = useRouter();
  return <PickMe tripId={tripId} members={members} onDone={() => router.refresh()} />;
}
