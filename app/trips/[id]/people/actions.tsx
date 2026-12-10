"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { errorText } from "@/lib/errors";
import { createClient } from "@/lib/supabase/client";
import { PickMe } from "../pick-me";

type Open = { id: string; name: string }[];

/**
 * Asks who it's for and makes a single-use link (7 days). Sharing is a second tap: iPhones only open the share sheet
 * straight from a tap, not after waiting on the server.
 */
export function InviteLink({ tripId, members }: { tripId: string; members: Open }) {
  const router = useRouter();
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [picking, setPicking] = useState(false);
  const [made, setMade] = useState<{ url: string; text: string } | null>(null);

  async function invite(member: { id: string; name: string } | null) {
    setBusy(true);
    const res = await createClient().rpc("create_invite", { p_trip: tripId, p_member: member?.id ?? null });
    setBusy(false);
    setPicking(false);
    if (res.error) return setMsg(errorText(res));
    router.refresh(); // shows it under "Invited, not joined yet"
    setMade({
      url: `${location.origin}/invite/${res.data}`,
      text: member ? `${member.name}, join our trip notes on OweYeah` : "Join our trip notes on OweYeah",
    });
  }

  async function share() {
    if (!made) return;
    try {
      if (navigator.share) await navigator.share(made);
      else {
        await navigator.clipboard.writeText(made.url);
        setMsg("Link copied.");
      }
    } catch {
      setMsg("Couldn't open sharing. Copy the link above."); // closed or blocked; the link stays on screen
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-2">
      {made && (
        <div className="flex flex-col gap-2 rounded-2xl bg-surface p-4 shadow-sm">
          <p className="text-sm text-muted">Send this link. It works once, for 7 days.</p>
          <p className="text-sm break-all select-all">{made.url}</p>
          <div className="flex gap-2">
            <button type="button" onClick={share} className="h-11 flex-1 rounded-full bg-accent font-medium text-on-accent">
              Share link
            </button>
            <button type="button" onClick={() => setMade(null)} className="pill h-11 px-4">
              Done
            </button>
          </div>
        </div>
      )}
      {msg && (
        <p role="status" className="text-center text-sm text-muted">
          {msg}
        </p>
      )}
      {picking && (
        <div className="flex flex-col gap-2 rounded-2xl bg-surface p-4 shadow-sm">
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
          setMade(null);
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

export function CancelInvite({ code, name }: { code: string; name: string }) {
  const router = useRouter();
  const [error, setError] = useState("");

  async function cancel() {
    if (!confirm(`Cancel the invite for ${name}? The link stops working.`)) return;
    const res = await createClient().rpc("cancel_invite", { p_code: code });
    if (res.error) return setError(errorText(res));
    router.refresh();
  }

  return (
    <>
      {error && <span className="text-sm text-warn">{error}</span>}
      <button type="button" onClick={cancel} className="pill h-11 px-4 text-sm">
        Cancel
      </button>
    </>
  );
}

export function PickMeHere({ tripId, members }: { tripId: string; members: { id: string; name: string }[] }) {
  const router = useRouter();
  return <PickMe tripId={tripId} members={members} onDone={() => router.refresh()} />;
}
