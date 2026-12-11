"use client";
// The trip's public link /s/<token>: Share to GC (anyone on the trip), and the admin's on/off, Copy and Regenerate.
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { errorText } from "@/lib/errors";
import type { Entry } from "@/lib/parse";
import { linkText, summaryText } from "@/lib/share";
import { createClient } from "@/lib/supabase/client";

const shareUrl = (token: string) => `${location.origin}/s/${token}`;

/** Turns the public link on (always a new token) or off. */
function useSetShare(tripId: string) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function set(on: boolean) {
    setBusy(true);
    setError("");
    const res = await createClient().rpc("set_share_link", { p_trip: tripId, p_on: on });
    setBusy(false);
    if (res.error) return setError(errorText(res));
    router.refresh();
  }
  return { set, busy, error };
}

type ShareProps = {
  tripId: string;
  title: string;
  token: string | null; // null: the public link is off
  admin: boolean;
  archived?: boolean; // the summary is final: no "(trip ongoing…)"
  entries: Entry[];
  members: string[];
  gcash: Record<string, string | null | undefined>;
};

export function ShareToGc({ tripId, title, token, admin, archived = false, entries, members, gcash }: ShareProps) {
  const [open, setOpen] = useState(false);
  const [withSummary, setWithSummary] = useState(false);
  const [copied, setCopied] = useState(false);
  const { set, busy, error } = useSetShare(tripId);

  async function share() {
    const url = shareUrl(token!);
    const text = withSummary ? summaryText({ title, url, entries, members, gcash, now: new Date(), archived }) : linkText(title, url);
    try {
      // Phones: the share sheet, straight to Messenger, Viber or Telegram. Desktop: the clipboard.
      if (navigator.share && matchMedia("(pointer: coarse)").matches) await navigator.share({ text });
      else {
        await navigator.clipboard.writeText(text);
        setCopied(true);
      }
    } catch {
      // share sheet closed
    }
  }

  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="pill h-12 px-4 font-medium">
        Share to GC
      </button>
    );
  return (
    // Opens inside the summary's first card: the soft tint, not a card on a card.
    <div className="flex flex-col gap-3 rounded-2xl bg-field p-4">
      {token ? (
        <>
          <fieldset className="flex flex-col gap-1">
            <legend className="mb-1 font-medium">Share to GC</legend>
            <label className="flex min-h-11 items-center gap-2">
              <input type="radio" name="share" checked={!withSummary} onChange={() => setWithSummary(false)} />
              Link only <span className="text-sm text-muted">· always current</span>
            </label>
            <label className="flex min-h-11 items-center gap-2">
              <input type="radio" name="share" checked={withSummary} onChange={() => setWithSummary(true)} />
              Link + summary <span className="text-sm text-muted">· a snapshot of now</span>
            </label>
          </fieldset>
          <button type="button" onClick={share} className="h-12 rounded-full bg-accent font-medium text-on-accent">
            Share
          </button>
          {copied && (
            <p role="status" className="text-sm text-accent">
              Copied, paste in your GC
            </p>
          )}
        </>
      ) : admin ? (
        <>
          <p>
            Sharing is off. Turn on the public link: anyone with it sees the summary and everyone&apos;s GCash, no login.
          </p>
          <button type="button" disabled={busy} onClick={() => set(true)} className="h-12 rounded-full bg-accent font-medium text-on-accent disabled:opacity-50">
            Turn on the public link
          </button>
          {error && <p className="text-sm text-warn">{error}</p>}
        </>
      ) : (
        <p className="text-muted">Ask the admin to turn on sharing.</p>
      )}
      <button type="button" onClick={() => setOpen(false)} className="pill h-11 self-start px-4 text-sm">
        Close
      </button>
    </div>
  );
}

/** Admin, on the People page. */
export function PublicLink({ tripId, token }: { tripId: string; token: string | null }) {
  const { set, busy, error } = useSetShare(tripId);
  // Remembers which link was copied, so a new link (Regenerate, or off and on) shows "Copy" again.
  const [copied, setCopied] = useState<string | null>(null);
  // The address only exists in the browser; the server draws the link without it.
  const origin = useSyncExternalStore(() => () => {}, () => location.origin, () => "");
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-sm text-muted">Public link</h2>
      <div className="flex flex-col gap-3 rounded-2xl bg-surface p-4 shadow-sm">
        <p className="text-sm text-muted">
          Anyone with this link can see who owes who and everyone&apos;s GCash and QR codes. They can&apos;t see the notes, and
          they don&apos;t need to log in.
        </p>
        {token ? (
          <>
            <p className="truncate text-sm">{origin}/s/{token}</p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => navigator.clipboard.writeText(shareUrl(token)).then(() => setCopied(token))}
                className="pill h-11 px-4 text-sm"
              >
                {copied === token ? "Copied ✓" : "Copy"}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => confirm("Make a new link? The old one stops working.") && set(true)}
                className="pill h-11 px-4 text-sm"
              >
                New link
              </button>
              <button type="button" disabled={busy} onClick={() => set(false)} className="h-11 rounded-full border border-danger px-4 text-sm text-danger">
                Turn off
              </button>
            </div>
          </>
        ) : (
          <button type="button" disabled={busy} onClick={() => set(true)} className="pill h-11 self-start px-4 text-sm">
            Turn on
          </button>
        )}
        {error && <p className="text-sm text-warn">{error}</p>}
      </div>
    </section>
  );
}
