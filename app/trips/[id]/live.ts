// Live sync: Yjs updates and cursors over the trip's private Realtime broadcast channel ("trip:<id>").
// Saving stays in notepad.tsx: each device saves its own edits, so updates that arrive here are never saved again.
import type { SupabaseClient } from "@supabase/supabase-js";
import { applyAwarenessUpdate, encodeAwarenessUpdate, removeAwarenessStates, type Awareness } from "y-protocols/awareness";
import * as Y from "yjs";
import { fromBase64, toBase64 } from "@/lib/doc";

type Msg = { payload?: { u?: string; c?: string } };

/**
 * Joins the channel. On every (re)connect, `catchUp` loads what was saved meanwhile, then this asks the others for edits
 * they haven't saved yet. Returns a function that leaves.
 */
export function goLive(
  supabase: SupabaseClient,
  tripId: string,
  doc: Y.Doc,
  awareness: Awareness,
  catchUp: () => Promise<void>,
  notTyped: unknown[], // origins that aren't typing (the saved copy, the phone's copy): sent only on request, never broadcast
) {
  const channel = supabase.channel(`trip:${tripId}`, { config: { private: true, broadcast: { self: false } } });
  let ready = false;
  let docs: Uint8Array[] = [];
  const cursors = new Set<number>();
  let timer: ReturnType<typeof setTimeout> | null = null;

  // shortcut: one broadcast is capped at 256 KB (free tier); a bigger batch fails to send but is still saved and loaded later.
  const send = (event: string, u: Uint8Array, extra?: { c: string }) =>
    channel.send({ type: "broadcast", event, payload: { u: toBase64(u), ...extra } });
  // Batched about every 100 ms to stay inside the free tier's message quota.
  const flush = () => {
    timer = null;
    if (!ready) return;
    // Nobody else has the trip open: send nothing. Edits are saved anyway, and whoever opens it next says "hello"
    // and gets what they're missing.
    if (awareness.getStates().size > 1) {
      const cursor = cursors.size ? encodeAwarenessUpdate(awareness, [...cursors]) : null;
      // Typing moves the cursor too: both go in one message ("c" beside the edit), half the quota.
      if (docs.length) send("doc", Y.mergeUpdates(docs), cursor ? { c: toBase64(cursor) } : undefined);
      else if (cursor) send("cursor", cursor);
    }
    docs = [];
    cursors.clear();
  };
  const soon = () => (timer ??= setTimeout(flush, 100));
  const sendMissing = (sv: Uint8Array) => {
    const diff = Y.encodeStateAsUpdate(doc, sv);
    if (diff.length > 2) send("doc", diff); // 2 bytes = nothing new
  };

  // Only typing goes out. The phone's copy can be the whole doc; whatever others lack of it, they get through "hello" / "sv".
  const onDoc = (u: Uint8Array, origin: unknown) => {
    if (origin === "remote" || notTyped.includes(origin)) return;
    docs.push(u);
    soon();
  };
  const onCursor = ({ added, updated, removed }: Record<string, number[]>, origin: unknown) => {
    if (origin === "remote") return;
    for (const id of [...added, ...updated, ...removed]) cursors.add(id);
    soon();
  };
  doc.on("update", onDoc);
  awareness.on("update", onCursor);

  // Messages come from people with access to the trip, but a broken one mustn't break the page.
  const read = (m: Msg, part: "u" | "c" = "u") => {
    try {
      const s = m.payload?.[part];
      return s ? fromBase64(s) : null;
    } catch {
      return null;
    }
  };
  channel
    .on("broadcast", { event: "doc" }, (m: Msg) => {
      const u = read(m);
      if (u) Y.applyUpdate(doc, u, "remote");
      const c = read(m, "c");
      if (c) applyAwarenessUpdate(awareness, c, "remote");
    })
    .on("broadcast", { event: "cursor" }, (m: Msg) => {
      const u = read(m);
      if (u) applyAwarenessUpdate(awareness, u, "remote");
    })
    .on("broadcast", { event: "hello" }, (m: Msg) => {
      // Someone (re)joined: send what they're missing, my cursor, and my state so they can send what I'm missing.
      const sv = read(m);
      if (!sv) return;
      sendMissing(sv);
      send("cursor", encodeAwarenessUpdate(awareness, [doc.clientID]));
      send("sv", Y.encodeStateVector(doc));
    })
    .on("broadcast", { event: "sv" }, (m: Msg) => {
      const sv = read(m);
      if (sv) sendMissing(sv); // e.g. edits I made offline on an earlier visit
    })
    .on("broadcast", { event: "bye" }, (m: { payload?: { id?: unknown } }) => {
      const id = m.payload?.id;
      if (Number.isInteger(id) && id !== doc.clientID) removeAwarenessStates(awareness, [id as number], "remote");
    });

  const sendMyCursor = () => ready && send("cursor", encodeAwarenessUpdate(awareness, [doc.clientID]));
  // Others stop sending to a hidden page (it said "bye"), so coming back asks for what was missed, like a reconnect.
  // Re-setting my state bumps its clock: others ignore a cursor they've already seen, and wouldn't count me as here.
  const sayHello = () => {
    if (!ready) return;
    awareness.setLocalState(awareness.getLocalState());
    send("hello", Y.encodeStateVector(doc));
    sendMyCursor();
  };
  // Phones don't say goodbye on reload or when the app goes to the background, so others would keep a stale cursor
  // for ~30 s (and a new one after a reload): hide it when the page is hidden, show it again when it's back.
  const onVisibility = () =>
    document.visibilityState === "hidden"
      ? ready && channel.send({ type: "broadcast", event: "bye", payload: { id: doc.clientID } })
      : sayHello();
  document.addEventListener("visibilitychange", onVisibility);

  supabase.realtime.setAuth().then(() =>
    channel.subscribe(async (status) => {
      ready = status === "SUBSCRIBED";
      if (!ready) return;
      await catchUp().catch(() => {}); // offline or not loaded yet: the save loop loads everything anyway
      sayHello(); // others may have dropped my cursor while this phone was away
      flush(); // edits made while disconnected
    }),
  );

  return () => {
    document.removeEventListener("visibilitychange", onVisibility);
    removeAwarenessStates(awareness, [doc.clientID], "local");
    flush();
    if (timer) clearTimeout(timer);
    doc.off("update", onDoc);
    awareness.off("update", onCursor);
    supabase.removeChannel(channel);
  };
}
