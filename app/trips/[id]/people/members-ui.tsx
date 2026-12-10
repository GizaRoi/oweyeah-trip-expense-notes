"use client";
// Members: anyone on the trip adds; the admin renames (or merges, by renaming to an existing name) and removes.
import { useRouter } from "next/navigation";
import { useState } from "react";
import { checkMemberName } from "@/lib/parse";
import { addMember, mergeMember, removeMember, renameMember } from "../members";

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
    <div className="flex flex-col gap-3 rounded-3xl bg-white p-4 shadow-sm">
      <p>
        {count} {count === 1 ? "expense is" : "expenses are"} split with everyone. Is {name} in {count === 1 ? "it" : "them"} too?
      </p>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={a.busy} onClick={() => a.add(name, false)} className="h-11 rounded-full bg-accent px-4 font-medium text-white disabled:opacity-50">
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

export function Members({ tripId, members, admin }: { tripId: string; members: M[]; admin: boolean }) {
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
          <Row key={m.id} tripId={tripId} m={m} members={members} admin={admin} />
        ))}
      </ul>
      {a.ask ? (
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

  async function run(act: Promise<{ error?: string }>) {
    setBusy(true);
    const res = await act;
    setBusy(false);
    if (res.error) return setError(res.error);
    setError("");
    setEditing(false);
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
          <button type="submit" disabled={busy} className="h-11 rounded-full bg-accent px-4 text-sm font-medium text-white disabled:opacity-50">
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
                onClick={() => confirm(`Remove ${m.name} from the trip?`) && run(removeMember(tripId, m.id))}
                className="pill h-11 px-3 text-sm text-muted disabled:opacity-50"
              >
                Remove
              </button>
            </>
          )}
        </div>
      )}
      {error && <p className="text-sm text-warn">{error}</p>}
    </li>
  );
}
