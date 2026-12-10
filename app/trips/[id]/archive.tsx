"use client";
// Archive (admin only, always a tap: an even trip may still be a plan that's adding costs), Delete trip, Leave trip.
import { useRouter } from "next/navigation";
import { useState } from "react";
import { errorText } from "@/lib/errors";
import { createClient } from "@/lib/supabase/client";
import { deleteTrip } from "./trip-actions";

function useArchive(tripId: string) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function set(on: boolean) {
    setBusy(true);
    const res = await createClient().rpc("set_archived", { p_trip: tripId, p_on: on });
    setBusy(false);
    if (res.error) return setError(errorText(res));
    setError("");
    router.refresh();
  }
  return { set, busy, error };
}

/** Top of an archived trip. */
export function ArchivedBanner({ tripId, admin }: { tripId: string; admin: boolean }) {
  const a = useArchive(tripId);
  return (
    <div role="status" className="mx-4 mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl bg-surface px-4 py-2 text-sm shadow-sm">
      <span className="flex-1">Archived: the notes are read-only. Paying up still works.</span>
      {admin && (
        <button type="button" disabled={a.busy} onClick={() => a.set(false)} className="min-h-11 font-medium text-accent disabled:opacity-50">
          Unarchive
        </button>
      )}
      {a.error && <span className="w-full text-warn">{a.error}</span>}
    </div>
  );
}

/** Under the summary when everyone's even. Only a suggestion: nothing happens unless the admin taps it. */
export function ArchiveSuggestion({ tripId }: { tripId: string }) {
  const a = useArchive(tripId);
  return (
    <div className="flex flex-col gap-1 rounded-2xl bg-surface px-4 py-3 shadow-sm">
      <p className="text-sm">
        Everyone&apos;s even 🎉 Done with this trip?{" "}
        <button type="button" disabled={a.busy} onClick={() => a.set(true)} className="min-h-11 font-medium text-accent disabled:opacity-50">
          Archive it
        </button>
      </p>
      {a.error && <p className="text-sm text-warn">{a.error}</p>}
    </div>
  );
}

/** People page, bottom: Archive / Unarchive and Delete (admin), or Leave (everyone else). */
export function TripSection({ tripId, title, admin, archived }: { tripId: string; title: string; admin: boolean; archived: boolean }) {
  const router = useRouter();
  const a = useArchive(tripId);
  const [deleting, setDeleting] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function remove() {
    setBusy(true);
    const res = await deleteTrip(tripId, typed);
    setBusy(false);
    if (res.error) return setError(res.error);
    router.replace("/trips");
  }

  async function leave() {
    if (!confirm(`Leave ${title}? You won't be able to open it. Your name stays in the notes, so what you owe or are owed still counts.`)) return;
    const res = await createClient().rpc("leave_trip", { p_trip: tripId });
    if (res.error) return setError(errorText(res));
    router.replace("/trips");
  }

  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-sm text-muted">Trip</h2>
      <div className="flex flex-col gap-3 rounded-2xl bg-surface p-4 shadow-sm">
        {admin ? (
          <>
            <p className="text-sm text-muted">
              {archived ? "Archived: the notes and the people are read-only. Paying up still works." : "Archive it when it's done: the notes become read-only, paying up still works."}
            </p>
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={a.busy} onClick={() => a.set(!archived)} className="pill h-11 px-4 text-sm disabled:opacity-50">
                {archived ? "Unarchive" : "Archive trip"}
              </button>
              {!deleting && (
                <button type="button" onClick={() => setDeleting(true)} className="h-11 rounded-full border border-danger px-4 text-sm text-danger">
                  Delete trip
                </button>
              )}
            </div>
            {deleting && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  remove();
                }}
                className="flex flex-col gap-2 border-t border-field pt-3"
              >
                <p className="text-sm">
                  This deletes the notes, everyone&apos;s payments, QR codes and receipts, and every link. It can&apos;t be undone. Type <b>{title}</b> to confirm.
                </p>
                <input value={typed} onChange={(e) => setTyped(e.target.value)} aria-label="Trip name" autoCapitalize="none" className="h-11 rounded-full bg-field px-4" />
                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={busy || typed.trim().toLowerCase() !== title.trim().toLowerCase()}
                    className="h-11 rounded-full border border-danger px-4 text-sm text-danger disabled:opacity-40"
                  >
                    Delete {title}
                  </button>
                  <button type="button" onClick={() => (setDeleting(false), setTyped(""))} className="pill h-11 px-4 text-sm">
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </>
        ) : (
          <>
            {archived && <p className="text-sm text-muted">This trip is archived.</p>}
            <button type="button" onClick={leave} className="pill h-11 self-start px-4 text-sm">
              Leave trip
            </button>
          </>
        )}
        {(error || a.error) && <p className="text-sm text-warn">{error || a.error}</p>}
      </div>
    </section>
  );
}
