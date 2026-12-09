"use client";
// "Which one is you?": link your account to a member nobody has picked yet. Optional.
import { useState } from "react";
import { errorText } from "@/lib/errors";
import { createClient } from "@/lib/supabase/client";

export function PickMe({ tripId, members, onDone }: { tripId: string; members: { id: string; name: string }[]; onDone: () => void }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function pick(id: string) {
    setBusy(true);
    const res = await createClient().rpc("claim_member", { p_trip: tripId, p_member: id });
    setBusy(false);
    if (res.error) return setError(errorText(res));
    onDone();
  }

  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm text-muted">Which one is you? Your transfers show first.</p>
      <div className="flex flex-wrap gap-2">
        {members.map((m) => (
          <button key={m.id} type="button" disabled={busy} onClick={() => pick(m.id)} className="pill h-11 px-4 disabled:opacity-50">
            {m.name}
          </button>
        ))}
      </div>
      {error && <p className="text-sm text-warn">{error}</p>}
    </div>
  );
}
