"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { errorText } from "@/lib/errors";
import { createClient } from "@/lib/supabase/client";
import { PickMe } from "../pick-me";

type Open = { id: string; name: string }[];

/** Asks who it's for, makes a single-use link (7 days) for them, and opens the share sheet (or copies it). */
export function InviteLink({ tripId, members }: { tripId: string; members: Open }) {
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [picking, setPicking] = useState(false);

  async function invite(member: { id: string; name: string } | null) {
    setBusy(true);
    const res = await createClient().rpc("create_invite", { p_trip: tripId, p_member: member?.id ?? null });
    setBusy(false);
    setPicking(false);
    if (res.error) return setMsg(errorText(res));
    const url = `${location.origin}/invite/${res.data}`;
    const text = member ? `${member.name}, join our trip notes on OweYeah` : "Join our trip notes on OweYeah";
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
      {picking && (
        <div className="flex flex-col gap-2 rounded-2xl bg-white p-4 shadow-sm">
          <p className="text-sm text-muted">Who&apos;s this link for?</p>
          <div className="flex flex-wrap gap-2">
            {members.map((m) => (
              <button key={m.id} type="button" disabled={busy} onClick={() => invite(m)} className="pill h-11 px-4 disabled:opacity-50">
                {m.name}
              </button>
            ))}
            <button type="button" disabled={busy} onClick={() => invite(null)} className="pill h-11 px-4 text-muted disabled:opacity-50">
              Someone not on the list
            </button>
          </div>
        </div>
      )}
      <button
        type="button"
        onClick={() => {
          setMsg("");
          setPicking(!picking);
        }}
        disabled={busy}
        aria-expanded={picking}
        className="h-12 w-full rounded-full bg-foreground font-medium text-background disabled:opacity-50"
      >
        {picking ? "Cancel" : "Invite someone to edit"}
      </button>
    </div>
  );
}

export function Remove({ tripId, user, name }: { tripId: string; user: string; name: string }) {
  const router = useRouter();
  const [error, setError] = useState("");

  async function remove() {
    if (!confirm(`Remove ${name}? They won't be able to open or edit the trip.`)) return;
    const res = await createClient().rpc("remove_collaborator", { p_trip: tripId, p_user: user });
    if (res.error) return setError(errorText(res));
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
