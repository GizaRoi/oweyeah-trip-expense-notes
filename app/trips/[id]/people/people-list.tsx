"use client";
// People: one row per person (name + where they stand), and ⋯ opens everything about them in a sheet.
// Personal links: "Sent" is remembered on this phone, "Opened" comes from the server. No "copy all": pasting every
// link in the GC would let anyone act as anyone.
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Sheet } from "@/app/motion";
import { errorText } from "@/lib/errors";
import { checkMemberName } from "@/lib/parse";
import { createClient } from "@/lib/supabase/client";
import { mergeMember, removeMember, renameMember, type RemovePreview } from "../members";
import { ShowQr } from "./links";
import { AddQuestion, RemoveSheet, useAddMember } from "./members-ui";

export type Person = {
  id: string;
  name: string;
  aliases: string[];
  you: boolean;
  /** Linked to an account: they use the app, so no personal link to send. */
  account: string | null;
  role: "admin" | "collaborator" | null;
  /** Admin only. */
  link: { token: string; opened: boolean } | null;
  invite: { code: string; until: string } | null;
};

const sentKey = (id: string) => `oweyeah-sent-${id}`;
const linkUrl = (token: string) => `${location.origin}/m/${token}`;

export function PeopleList({ tripId, title, people, admin, archived }: { tripId: string; title: string; people: Person[]; admin: boolean; archived: boolean }) {
  const router = useRouter();
  const [sent, setSent] = useState<Record<string, boolean>>({});
  const [open, setOpen] = useState<string | null>(null);
  const [qr, setQr] = useState<number | null>(null);
  const [input, setInput] = useState("");
  const [error, setError] = useState("");
  const add = useAddMember(tripId, () => {
    setInput("");
    router.refresh();
  });

  // Remembered per token, so a reset link counts as not sent again.
  // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage only exists in the browser
  useEffect(() => setSent(Object.fromEntries(people.map((p) => [p.id, !!p.link && localStorage.getItem(sentKey(p.id)) === p.link.token]))), [people]);

  async function send(p: Person) {
    if (!p.link) return;
    const text = `Hi ${p.name}! Your OweYeah link for ${title}: see what you owe, mark payments, add your GCash. It's just for you, don't forward:`;
    try {
      if (navigator.share) await navigator.share({ text, url: linkUrl(p.link.token) });
      else await navigator.clipboard.writeText(`${text} ${linkUrl(p.link.token)}`);
    } catch {
      return; // share sheet closed: not sent
    }
    localStorage.setItem(sentKey(p.id), p.link.token);
    setSent((s) => ({ ...s, [p.id]: true }));
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const c = checkMemberName(input, people.flatMap((p) => [p.name, ...p.aliases]));
    if (c.error) return setError(c.error);
    setError("");
    add.add(c.name);
  }

  const status = (p: Person) =>
    [
      p.you && "you",
      p.role === "admin" ? "admin" : p.role ? "can edit" : p.invite && "invited to edit",
      p.link && !p.account && (p.link.opened ? "opened their link ✓" : sent[p.id] ? "link sent" : "link not sent"),
    ].filter((x): x is string => !!x);
  const withLinks = people.filter((p) => p.link);
  const next = people.find((p) => p.link && !p.account && !p.link.opened && !sent[p.id]);
  const person = people.find((p) => p.id === open);
  const canEdit = admin && !archived;

  return (
    <section id="links" className="flex flex-col gap-2">
      <h2 className="text-sm text-muted">People ({people.length})</h2>
      <ul className="flex flex-col divide-y divide-field rounded-2xl bg-surface shadow-sm">
        {people.map((p) => {
          const s = status(p);
          return (
            <li key={p.id} className="flex min-h-14 items-center gap-2 py-2 pr-2 pl-4">
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate">
                  {p.name}
                  {p.aliases.length > 0 && <span className="text-sm text-muted"> · also {p.aliases.join(", ")}</span>}
                </span>
                {s.length > 0 && (
                  <span className={`truncate text-sm ${p.link?.opened && !p.account ? "text-accent" : "text-muted"}`}>{s.join(" · ")}</span>
                )}
              </span>
              {next === p && (
                <button type="button" onClick={() => send(p)} className="h-11 shrink-0 rounded-full bg-accent px-4 text-sm font-medium text-on-accent">
                  Send link
                </button>
              )}
              {admin && (
                <button
                  type="button"
                  onClick={() => setOpen(p.id)}
                  aria-label={`More for ${p.name}`}
                  className="grid size-11 shrink-0 place-items-center rounded-full bg-field text-lg leading-none text-muted"
                >
                  ⋯
                </button>
              )}
            </li>
          );
        })}
        {!archived && !add.ask && (
          <li>
            <form onSubmit={submit} className="flex items-center gap-2 p-2">
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="+ Add someone"
                aria-label="New member's name"
                autoCapitalize="none"
                className="h-11 min-w-0 flex-1 rounded-full bg-transparent px-3"
              />
              {input.trim() && (
                <button type="submit" disabled={add.busy} className="h-11 rounded-full bg-accent px-4 text-sm font-medium text-on-accent disabled:opacity-50">
                  Add
                </button>
              )}
            </form>
          </li>
        )}
      </ul>
      {add.ask && <AddQuestion a={add} />}
      {(error || (!add.ask && add.error)) && <p className="text-sm text-warn">{error || add.error}</p>}

      {person && (
        <Sheet label={person.name} onClose={() => setOpen(null)}>
          {(close) => (
            <PersonActions
              tripId={tripId}
              p={person}
              status={status(person)}
              people={people}
              canEdit={canEdit}
              onSend={() => send(person)}
              onQr={() => (close(), setQr(withLinks.indexOf(person)))}
              onDone={() => (close(), router.refresh())}
            />
          )}
        </Sheet>
      )}
      {qr !== null && (
        <ShowQr
          links={withLinks.map((p) => ({ member_id: p.id, name: p.name, token: p.link!.token, opened_at: null }))}
          at={qr}
          onMove={setQr}
          onClose={() => setQr(null)}
        />
      )}
    </section>
  );
}

const ACT = "flex min-h-12 w-full items-center justify-between gap-2 rounded-2xl bg-surface px-4 py-2 text-left shadow-sm disabled:opacity-50";

function PersonActions(props: {
  tripId: string;
  p: Person;
  status: string[];
  people: Person[];
  canEdit: boolean;
  onSend: () => void;
  onQr: () => void;
  onDone: () => void;
}) {
  const { tripId, p, people, canEdit, onDone } = props;
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState(p.name);
  const [preview, setPreview] = useState<RemovePreview | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // Server actions answer { error: "text for people" }; database calls answer a raw error, which errorText words.
  async function run(act: PromiseLike<{ error?: string }>) {
    setBusy(true);
    const res = await act;
    setBusy(false);
    if (res.error) return setError(res.error);
    onDone();
  }
  const rpc = (fn: "reset_member_link" | "cancel_invite" | "remove_collaborator", args: Record<string, string>) =>
    run(createClient().rpc(fn, args as never).then((r) => ({ error: errorText(r) || undefined })));

  function save(e: React.FormEvent) {
    e.preventDefault();
    const other = people.find((x) => x.id !== p.id && [x.name, ...x.aliases].some((n) => n.toLowerCase() === name.trim().toLowerCase()));
    if (other) {
      if (confirm(`Merge ${p.name} into ${other.name}? ${p.name}'s expenses and payments become ${other.name}'s.`)) run(mergeMember(tripId, p.id, other.id));
      return;
    }
    const c = checkMemberName(name, []);
    if (c.error) return setError(c.error);
    if (c.name === p.name) return setRenaming(false);
    run(renameMember(tripId, p.id, c.name));
  }

  async function askRemove() {
    setBusy(true);
    const res = await removeMember(tripId, p.id);
    setBusy(false);
    if (res.error) return setError(res.error);
    setError("");
    setPreview(res.preview ?? null);
  }

  if (preview) return <RemoveSheet p={preview} busy={busy} onConfirm={() => run(removeMember(tripId, p.id, true))} onClose={() => setPreview(null)} />;

  return (
    <>
      <div>
        <h2 className="text-lg font-semibold">{p.name}</h2>
        {props.status.length > 0 && <p className="text-sm text-muted">{props.status.join(" · ")}</p>}
      </div>

      {renaming ? (
        <form onSubmit={save} className="flex gap-2">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-label={`New name for ${p.name}`}
            autoFocus
            autoCapitalize="none"
            className="pill h-11 min-w-0 flex-1 px-4"
          />
          <button type="submit" disabled={busy} className="h-11 rounded-full bg-accent px-4 text-sm font-medium text-on-accent disabled:opacity-50">
            Save
          </button>
          <button type="button" onClick={() => (setRenaming(false), setName(p.name), setError(""))} className="h-11 px-2 text-sm text-muted">
            Cancel
          </button>
        </form>
      ) : (
        <div className="flex flex-col gap-2">
          {p.link && !p.account && (
            <>
              <button type="button" onClick={props.onSend} className={`${ACT} bg-accent! font-medium text-on-accent`}>
                Send their personal link <span aria-hidden>›</span>
              </button>
              <button type="button" onClick={props.onQr} className={ACT}>
                Show it as a QR code <span aria-hidden>›</span>
              </button>
            </>
          )}
          {canEdit && (
            <button type="button" onClick={() => setRenaming(true)} className={ACT}>
              Rename <span aria-hidden>›</span>
            </button>
          )}
          {p.link && !p.account && (
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                confirm(`Reset ${p.name}'s link? The old one stops working, and you'll need to send the new one.`) &&
                rpc("reset_member_link", { p_member: p.id })
              }
              className={ACT}
            >
              Reset their link <span className="text-sm text-muted">the old one stops working</span>
            </button>
          )}
          {p.invite && (
            <button
              type="button"
              disabled={busy}
              onClick={() => confirm(`Cancel the invite for ${p.name}? The link stops working.`) && rpc("cancel_invite", { p_code: p.invite!.code })}
              className={ACT}
            >
              Cancel the invite to edit <span className="text-sm text-muted">works until {p.invite.until}</span>
            </button>
          )}
          {p.role === "collaborator" && p.account && (
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                confirm(`Stop ${p.name} editing? They won't be able to open the trip in the app.`) &&
                rpc("remove_collaborator", { p_trip: tripId, p_user: p.account! })
              }
              className="min-h-12 w-full rounded-2xl border border-danger px-4 text-left text-danger disabled:opacity-50"
            >
              Stop {p.name} editing
            </button>
          )}
          {canEdit && (
            <button type="button" disabled={busy} onClick={askRemove} className="min-h-12 w-full rounded-2xl border border-danger px-4 text-left text-danger disabled:opacity-50">
              Remove {p.name} from the trip
            </button>
          )}
        </div>
      )}
      {error && <p className="text-sm text-warn">{error}</p>}
    </>
  );
}
