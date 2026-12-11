"use client";
// The trip's notes (one Yjs doc) and the summary computed from them.
// Saving: edits queue up and go to trip_doc_updates every ~1.5 s; the doc also lives in IndexedDB, so it works offline.
// Live: edits and cursors also go to everyone else on the trip right away (live.ts); each device saves only its own.
import type { EditorView } from "@codemirror/view";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { IndexeddbPersistence } from "y-indexeddb";
import { Awareness } from "y-protocols/awareness";
import * as Y from "yjs";
import { fromBytea, toBytea, unsaved } from "@/lib/doc";
import { parseNotes, type Entry, type Member } from "@/lib/parse";
import { appendText } from "@/lib/pay";
import { summarize } from "@/lib/settle";
import { createClient } from "@/lib/supabase/client";
import { Editor, type ChipActions } from "./editor";
import { FixSheet } from "./fix-sheet";
import { AddQuestion, useAddMember } from "./people/members-ui";
import { goLive } from "./live";
import { MyDetails } from "@/app/pay/ui";
import { ArchivedBanner, ArchiveSuggestion } from "./archive";
import { GuideButton } from "./guide-sheet";
import { ShareToGc } from "./share";
import { SupportButton } from "@/app/support";
import { Summary, type Pay } from "./summary";
import { BackIcon } from "@/app/back-icon";

const COLORS = ["#16a34a", "#2563eb", "#db2777", "#d97706", "#7c3aed", "#0891b2"];

type Props = { tripId: string; title: string; members: Member[]; me: string | null; pay: Pay | null; unopened: number; share: { token: string | null; admin: boolean }; archived: boolean };

export function Notepad({ tripId, title, members: fresh, me, pay, unopened, share, archived }: Props) {
  // Same members after a data refresh (e.g. after Mark as paid) keep the same array, so the editor isn't rebuilt.
  const [members, setMembers] = useState(fresh);
  if (JSON.stringify(members) !== JSON.stringify(fresh)) setMembers(fresh);
  const [doc] = useState(() => new Y.Doc());
  const [awareness] = useState(() => new Awareness(doc));
  const ytext = doc.getText("notes");
  const [text, setText] = useState("");
  // limit: a message our SQL raises on purpose (e.g. the notes are too big), shown as written.
  const [problem, setProblem] = useState<"offline" | "error" | { limit: string } | null>(null);
  const view = useRef<EditorView | null>(null);
  const router = useRouter();
  const [fixing, setFixing] = useState<Entry | null>(null);
  const adding = useAddMember(tripId, () => router.refresh());
  const actions: ChipActions = useRef({ fix: setFixing, add: (name: string) => adding.add(name) });
  // eslint-disable-next-line react-hooks/refs -- the chips call the latest handlers at tap time
  actions.current = { fix: setFixing, add: (name: string) => adding.add(name) };

  useEffect(() => {
    const show = () => setText(ytext.toString());
    ytext.observe(show);
    const supabase = createClient();
    const idb = new IndexeddbPersistence(`oweyeah-trip-${tripId}`, doc);
    const queue: Uint8Array[] = [];
    // Not "remote": whoever typed it saves it. Not "server" or idb: already saved, or covered by the unsaved() diff below.
    const queueLocal = (u: Uint8Array, origin: unknown) => !["server", "remote", idb].includes(origin as never) && queue.push(u);
    doc.on("update", queueLocal);
    let loaded = false;
    let busy = false;
    let lastId = 0;

    async function load() {
      await idb.whenSynced;
      const snap = await supabase.from("trip_doc_snapshots").select("state, upto_id").eq("trip_id", tripId).maybeSingle();
      if (snap.error) throw snap;
      const rows = await supabase
        .from("trip_doc_updates")
        .select("id, update")
        .eq("trip_id", tripId)
        .gt("id", snap.data?.upto_id ?? 0)
        .order("id");
      if (rows.error) throw rows;
      const parts = [...(snap.data ? [snap.data.state] : []), ...rows.data.map((r) => r.update)].map(fromBytea);
      const server = Y.mergeUpdates([Y.encodeStateAsUpdate(new Y.Doc()), ...parts]);
      Y.applyUpdate(doc, server, "server");
      lastId = rows.data.at(-1)?.id ?? snap.data?.upto_id ?? 0;
      const diff = unsaved(doc, server); // edits made offline on an earlier visit
      if (diff) queue.unshift(diff);
      loaded = true;
      // shortcut: PostgREST returns at most 1000 rows; the snapshot keeps the tail short, revisit if a write ever fails here.
      if (rows.data.length > 200)
        await supabase
          .from("trip_doc_snapshots")
          .upsert({ trip_id: tripId, state: toBytea(server), upto_id: rows.data.at(-1)!.id });
    }

    // After a reconnect: what others saved while this device wasn't listening.
    async function catchUp() {
      if (!loaded) return;
      const rows = await supabase.from("trip_doc_updates").select("id, update").eq("trip_id", tripId).gt("id", lastId).order("id");
      if (rows.error) throw rows;
      if (!rows.data.length) return;
      Y.applyUpdate(doc, Y.mergeUpdates(rows.data.map((r) => fromBytea(r.update))), "server");
      lastId = rows.data.at(-1)!.id;
    }

    awareness.setLocalStateField("user", { name: me ?? "Someone", color: COLORS[doc.clientID % COLORS.length] });
    const leave = goLive(supabase, tripId, doc, awareness, catchUp, ["server", idb]);

    async function tick() {
      if (busy) return;
      busy = true;
      try {
        if (!navigator.onLine) throw new Error("offline");
        if (!loaded) await load();
        if (queue.length && !archived) { // archived: read-only (the database refuses these too)
          const n = queue.length;
          const saved = await supabase
            .from("trip_doc_updates")
            .insert({ trip_id: tripId, update: toBytea(Y.mergeUpdates(queue.slice(0, n))) });
          if (saved.error) throw saved;
          queue.splice(0, n);
        }
        setProblem(null);
      } catch (e) {
        // status 0: the request never reached the server. Anything else is the server saying no; the badge stays generic.
        const offline = !navigator.onLine || (e as { status?: number }).status === 0;
        if (!offline && process.env.NODE_ENV !== "production") console.error(e);
        const err = (e as { error?: { code?: string; message?: string } }).error;
        // the edits stay queued and in IndexedDB; the next tick retries
        setProblem(offline ? "offline" : err?.code === "P0001" && err.message ? { limit: err.message } : "error");
      } finally {
        busy = false;
      }
    }

    tick();
    const timer = setInterval(tick, 1500);
    const onHide = () => document.visibilityState === "hidden" && tick();
    document.addEventListener("visibilitychange", onHide);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onHide);
      leave();
      doc.off("update", queueLocal);
      ytext.unobserve(show);
      idb.destroy();
    };
  }, [doc, ytext, awareness, tripId, me, archived]);

  const entries = useMemo(() => parseNotes(text, members), [text, members]);
  const names = useMemo(() => members.map((m) => m.name), [members]);
  const expenses = entries.flatMap((e) => (e.type === "expense" ? [e.expense] : []));
  const even = expenses.some((x) => x.kind !== "payment") && summarize(expenses, names).transfers.length === 0;

  // The cursor goes where the fix is most likely: see `at` in lib/parse.ts.
  function goToLine([n, col]: [number, number]) {
    const v = view.current;
    if (!v || n >= v.state.doc.lines) return;
    const line = v.state.doc.line(n + 1);
    v.dispatch({ selection: { anchor: line.from + Math.min(col, line.length) }, scrollIntoView: true });
    v.focus();
  }

  return (
    // Phone: editor, then summary, the page scrolls. Desktop: side by side, each column scrolls.
    // md:flex-none: with flex-1 the screen height is ignored and the page grows with the notes.
    <div className="appear group frame flex flex-1 flex-col md:h-dvh md:flex-none md:overflow-hidden">
      <header className="flex items-center gap-2 px-4 pt-4">
        <Link href="/trips" aria-label="Back to trips" className="pill grid size-11 shrink-0 place-items-center">
          <BackIcon />
        </Link>
        <h1 className="min-w-0 flex-1 truncate text-xl font-semibold">{title}</h1>
        {problem && (
          <span role="status" className={`pill shrink-0 px-3 py-1 text-xs ${problem === "offline" ? "text-muted" : "text-warn"}`}>
            {problem === "offline" ? "Offline, saved on this phone" : "Couldn't save yet, kept on this phone"}
          </span>
        )}
        <GuideButton
          names={names}
          onAdd={
            archived
              ? undefined
              : (line) => {
                  const v = view.current;
                  if (!v) return;
                  const end = v.state.doc.length;
                  const insert = appendText(v.state.doc.toString(), line);
                  v.dispatch({ changes: { from: end, insert }, selection: { anchor: end + insert.length }, scrollIntoView: true, userEvent: "input" });
                  v.focus();
                }
          }
        />
        <Link href={`/trips/${tripId}/people`} className="pill grid h-11 shrink-0 place-items-center px-4 text-sm">
          Manage
        </Link>
      </header>
      {typeof problem === "object" && problem && (
        <p role="alert" className="px-4 pt-2 text-sm text-warn">
          {problem.limit}
        </p>
      )}
      {archived && <ArchivedBanner tripId={tripId} admin={share.admin} />}
      <main className="flex flex-col gap-8 px-4 pt-4 pb-24 md:grid md:min-h-0 md:flex-1 md:grid-cols-2 md:grid-rows-[minmax(0,1fr)] md:gap-8 md:pb-6">
        <div className="overflow-hidden rounded-2xl bg-surface shadow-sm md:min-h-0">
          <Editor text={ytext} awareness={awareness} members={members} viewRef={view} actions={actions} readOnly={archived} />
        </div>
        {(adding.ask || adding.error) && (
          <div className="fixed inset-x-0 bottom-0 z-40 mx-auto w-full max-w-md p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            {adding.ask ? <AddQuestion a={adding} /> : <button type="button" role="alert" onClick={adding.cancel} className="pill w-full px-4 py-3 text-left text-sm text-warn">
                {adding.error} <span className="text-muted">· Close</span>
              </button>}
          </div>
        )}
        {fixing && (
          <FixSheet
            entry={fixing}
            members={members}
            onClose={() => setFixing(null)}
            onSave={(line) => {
              const v = view.current;
              if (!v || fixing.to >= v.state.doc.lines) return "The notes changed. Close this and try again.";
              const from = v.state.doc.line(fixing.from + 1).from;
              const to = v.state.doc.line(fixing.to + 1).to;
              if (v.state.sliceDoc(from, to) !== fixing.text) return "Someone changed this line. Close this and try again.";
              v.dispatch({ changes: { from, to, insert: line }, userEvent: "input" });
              setFixing(null);
            }}
          />
        )}
        <Summary entries={entries} members={names} me={me} onFix={archived ? undefined : goToLine} pay={pay ?? undefined}>
          {even && !archived && share.admin && <ArchiveSuggestion tripId={tripId} />}
          {even && (
            <SupportButton className="self-center py-2 text-sm text-muted">
              All settled · <span className="text-accent">Buy me a coffee :D</span>
            </SupportButton>
          )}
          {unopened > 0 && (
            <Link href={`/trips/${tripId}/people#links`} className="pill px-4 py-3 text-sm">
              {unopened} {unopened === 1 ? "person hasn't" : "people haven't"} opened their link · <span className="text-accent">Send</span>
            </Link>
          )}
          <ShareToGc
            tripId={tripId}
            title={title}
            {...share}
            archived={archived}
            entries={entries}
            members={names}
            gcash={Object.fromEntries(Object.entries(pay?.details ?? {}).map(([n, d]) => [n, d.gcash]))}
          />
          {pay?.token && me && <MyDetails token={pay.token} details={pay.details[me]} />}
        </Summary>
      </main>
      <SettleUpButton />
    </div>
  );
}

/** Phone: jumps to Settle up. Slides away once the Settle up heading is in the top half of the screen (tapping it scrolls there). */
function SettleUpButton() {
  const [there, setThere] = useState(false);
  useEffect(() => {
    const summary = document.getElementById("summary");
    if (!summary) return;
    // The root is the top half of the screen: "intersecting" = Settle up has reached it.
    const io = new IntersectionObserver(([e]) => setThere(e.isIntersecting || e.boundingClientRect.top < 0), { rootMargin: "0px 0px -50% 0px" });
    io.observe(summary);
    return () => io.disconnect();
  }, []);
  return (
    <a
      href="#summary"
      aria-hidden={there || undefined}
      tabIndex={there ? -1 : undefined}
      onClick={(e) => {
        e.preventDefault();
        const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
        document.getElementById("summary")?.scrollIntoView({ behavior: calm ? "auto" : "smooth" });
      }}
      className={`pill fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 px-5 py-3 font-medium transition-[translate,opacity] duration-300 group-has-[.cm-focused]:hidden motion-reduce:transition-none md:hidden ${there ? "pointer-events-none translate-y-[calc(100%+2rem)] opacity-0" : ""}`}
    >
      Settle up ↓
    </a>
  );
}
