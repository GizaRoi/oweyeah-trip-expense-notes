"use client";
// Adding a member (also from the notepad) and the remove preview. The list itself is people-list.tsx.
import { useState } from "react";
import { addMember, type RemovePreview } from "../members";


/** Adds a member; when expenses are split with everyone, first asks whether they're in those. */
export function useAddMember(tripId: string, onDone: () => void) {
  const [ask, setAsk] = useState<{ name: string; count: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function add(name: string, exclude?: boolean) {
    setBusy(true);
    setError("");
    const res = await addMember(tripId, name, exclude);
    setBusy(false);
    if (res.error) return setError(res.error);
    if (res.ask) return setAsk({ name, count: res.ask });
    setAsk(null);
    onDone();
  }
  return { add, ask, busy, error, cancel: () => (setAsk(null), setError("")) };
}

/** "Marco joins 12 expenses split with everyone." Include him, or leave him out of those. */
export function AddQuestion({ a }: { a: ReturnType<typeof useAddMember> }) {
  if (!a.ask) return null;
  const { name, count } = a.ask;
  return (
    <div className="flex flex-col gap-3 rounded-3xl bg-surface p-4 shadow-sm">
      <p>
        {count} {count === 1 ? "expense is" : "expenses are"} split with everyone. Is {name} in {count === 1 ? "it" : "them"} too?
      </p>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={a.busy} onClick={() => a.add(name, false)} className="h-11 rounded-full bg-accent px-4 font-medium text-on-accent disabled:opacity-50">
          Yes, include {name}
        </button>
        <button type="button" disabled={a.busy} onClick={() => a.add(name, true)} className="pill h-11 px-4 disabled:opacity-50">
          No, leave {name} out
        </button>
        <button type="button" onClick={a.cancel} className="h-11 px-3 text-sm text-muted">
          Cancel
        </button>
      </div>
      {a.error && <p className="text-sm text-warn">{a.error}</p>}
    </div>
  );
}

/** What removing someone changes in the notes, or which lines stop it. */
export function RemoveSheet({ p, busy, onConfirm, onClose }: { p: RemovePreview; busy: boolean; onConfirm: () => void; onClose: () => void }) {
  const lines = (l: string[]) => (
    <ul className="flex flex-col gap-1 font-mono text-sm">
      {l.map((x, i) => (
        <li key={i} className="break-words whitespace-pre-wrap">
          {x}
        </li>
      ))}
    </ul>
  );
  return (
    <div className="flex flex-col gap-3 rounded-3xl bg-surface p-4 shadow-sm">
      {p.blocked.length ? (
        <>
          <p>
            {p.name} can&apos;t be taken out of {p.blocked.length === 1 ? "this line" : "these lines"} automatically. Change who paid, or edit them, first:
          </p>
          {lines(p.blocked)}
          <button type="button" onClick={onClose} className="pill h-11 self-start px-4 text-sm">
            OK
          </button>
        </>
      ) : (
        <>
          <p className="font-medium">Remove {p.name}?</p>
          {p.shared > 0 && (
            <p className="text-sm">
              {p.name} is in {p.shared} {p.shared === 1 ? "expense" : "expenses"} split with everyone: everyone else&apos;s shares go up.
            </p>
          )}
          {p.changes.length > 0 && (
            <>
              <p className="text-sm">
                {p.changes.length === 1 ? "This line changes" : `These ${p.changes.length} lines change`} to leave {p.name} out:
              </p>
              <ul className="flex flex-col gap-2 font-mono text-sm">
                {p.changes.map((c, i) => (
                  <li key={i} className="flex flex-col break-words whitespace-pre-wrap">
                    <span className="text-muted line-through">{c.before}</span>
                    <span>{c.after}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
          {!p.shared && !p.changes.length && <p className="text-sm text-muted">{p.name} isn&apos;t in any expense.</p>}
          <div className="flex gap-2">
            <button type="button" disabled={busy} onClick={onConfirm} className="h-11 rounded-full border border-danger px-4 text-sm text-danger disabled:opacity-50">
              Remove {p.name}
            </button>
            <button type="button" onClick={onClose} className="pill h-11 px-4 text-sm">
              Cancel
            </button>
          </div>
        </>
      )}
    </div>
  );
}
