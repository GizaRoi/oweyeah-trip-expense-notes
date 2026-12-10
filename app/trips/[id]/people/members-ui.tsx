"use client";
// Members: anyone on the trip adds; the admin renames (or merges, by renaming to an existing name) and removes.
import { useRouter } from "next/navigation";
import { useState } from "react";
import { checkMemberName } from "@/lib/parse";
import { addMember, mergeMember, removeMember, renameMember, type RemovePreview } from "../members";

type M = { id: string; name: string; aliases: string[] };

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

export function Members({ tripId, members, admin, archived }: { tripId: string; members: M[]; admin: boolean; archived: boolean }) {
  const router = useRouter();
  const [input, setInput] = useState("");
  const a = useAddMember(tripId, () => {
    setInput("");
    router.refresh();
  });
  const [error, setError] = useState("");
  const taken = members.flatMap((m) => [m.name, ...m.aliases]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const c = checkMemberName(input, taken);
    if (c.error) return setError(c.error);
    setError("");
    a.add(c.name);
  }

  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-sm text-muted">People in the notes</h2>
      <ul className="flex flex-col">
        {members.map((m) => (
          <Row key={m.id} tripId={tripId} m={m} members={members} admin={admin && !archived} />
        ))}
      </ul>
      {archived ? null : a.ask ? (
        <AddQuestion a={a} />
      ) : (
        <form onSubmit={submit} className="flex gap-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Add someone"
            aria-label="New member's name"
            autoCapitalize="none"
            className="pill h-11 min-w-0 flex-1 px-4"
          />
          <button type="submit" disabled={a.busy || !input.trim()} className="pill h-11 px-4 text-sm disabled:opacity-50">
            Add
          </button>
        </form>
      )}
      {(error || (!a.ask && a.error)) && <p className="text-sm text-warn">{error || a.error}</p>}
    </section>
  );
}

function Row({ tripId, m, members, admin }: { tripId: string; m: M; members: M[]; admin: boolean }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(m.name);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<RemovePreview | null>(null);

  async function askRemove() {
    setBusy(true);
    const res = await removeMember(tripId, m.id);
    setBusy(false);
    if (res.error) return setError(res.error);
    setError("");
    setPreview(res.preview ?? null);
  }

  async function run(act: Promise<{ error?: string }>) {
    setBusy(true);
    const res = await act;
    setBusy(false);
    if (res.error) return setError(res.error);
    setError("");
    setEditing(false);
    setPreview(null);
    router.refresh();
  }

  function save(e: React.FormEvent) {
    e.preventDefault();
    const other = members.find((x) => x.id !== m.id && [x.name, ...x.aliases].some((n) => n.toLowerCase() === name.trim().toLowerCase()));
    if (other) {
      if (confirm(`Merge ${m.name} into ${other.name}? ${m.name}'s expenses and payments become ${other.name}'s.`)) run(mergeMember(tripId, m.id, other.id));
      return;
    }
    const c = checkMemberName(name, []);
    if (c.error) return setError(c.error);
    if (c.name === m.name) return setEditing(false);
    run(renameMember(tripId, m.id, c.name));
  }

  return (
    <li className="flex min-h-12 flex-col justify-center gap-1 py-1">
      {editing ? (
        <form onSubmit={save} className="flex gap-2">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-label={`New name for ${m.name}`}
            autoFocus
            autoCapitalize="none"
            className="pill h-11 min-w-0 flex-1 px-4"
          />
          <button type="submit" disabled={busy} className="h-11 rounded-full bg-accent px-4 text-sm font-medium text-on-accent disabled:opacity-50">
            Save
          </button>
          <button type="button" onClick={() => (setEditing(false), setName(m.name), setError(""))} className="h-11 px-2 text-sm text-muted">
            Cancel
          </button>
        </form>
      ) : (
        <div className="flex items-center gap-2">
          <span className="min-w-0 flex-1 truncate">
            {m.name}
            {m.aliases.length > 0 && <span className="text-sm text-muted"> · also {m.aliases.join(", ")}</span>}
          </span>
          {admin && (
            <>
              <button type="button" onClick={() => setEditing(true)} className="pill h-11 px-4 text-sm">
                Rename
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={askRemove}
                className="pill h-11 px-3 text-sm text-muted disabled:opacity-50"
              >
                Remove
              </button>
            </>
          )}
        </div>
      )}
      {preview && <RemoveSheet p={preview} busy={busy} onConfirm={() => run(removeMember(tripId, m.id, true))} onClose={() => setPreview(null)} />}
      {error && <p className="text-sm text-warn">{error}</p>}
    </li>
  );
}

/** What removing someone changes in the notes, or which lines stop it. */
function RemoveSheet({ p, busy, onConfirm, onClose }: { p: RemovePreview; busy: boolean; onConfirm: () => void; onClose: () => void }) {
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
