import type { SupabaseClient } from "@supabase/supabase-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Awareness } from "y-protocols/awareness";
import * as Y from "yjs";
import { goLive } from "./live";

// A fake Realtime: every channel of the same name hears the others' broadcasts (not its own), and counts what was sent.
type Handler = (m: { payload: unknown }) => void;
let sent: string[] = [];
let open: { handlers: Map<string, Handler> }[] = [];
const fakeSupabase = () =>
  ({
    realtime: { setAuth: () => Promise.resolve() },
    removeChannel: () => {},
    channel: () => {
      const me = { handlers: new Map<string, Handler>() };
      const ch = {
        on: (_t: string, f: { event: string }, h: Handler) => (me.handlers.set(f.event, h), ch),
        send: ({ event, payload }: { event: string; payload: unknown }) => {
          sent.push(event);
          for (const o of open) if (o !== me) o.handlers.get(event)?.({ payload });
          return Promise.resolve("ok");
        },
        subscribe: (cb: (s: string) => void) => (open.push(me), cb("SUBSCRIBED"), ch),
      };
      return ch;
    },
  }) as unknown as SupabaseClient;

// The page's visibility, for the "bye" on hidden and the catch-up on return.
let visibility = "visible";
const listeners: (() => void)[] = [];
const setVisibility = (v: string) => ((visibility = v), listeners.forEach((l) => l()));

function person() {
  const doc = new Y.Doc();
  const awareness = new Awareness(doc);
  awareness.setLocalStateField("user", { name: "x" });
  const leave = goLive(fakeSupabase(), "t", doc, awareness, () => Promise.resolve(), []);
  return { doc, awareness, text: doc.getText("notes"), leave };
}
const settle = async () => {
  await vi.advanceTimersByTimeAsync(200); // past the 100 ms batch
};

beforeEach(() => {
  vi.useFakeTimers();
  sent = [];
  open = [];
  vi.stubGlobal("document", {
    get visibilityState() {
      return visibility;
    },
    addEventListener: (_: string, l: () => void) => listeners.push(l),
    removeEventListener: () => {},
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  listeners.length = 0;
  visibility = "visible";
});

describe("live sync", () => {
  it("sends nothing while typing alone", async () => {
    const a = person();
    await settle();
    sent = [];
    a.text.insert(0, "roi paid grab 500");
    await settle();
    expect(sent).toEqual([]);
  });

  it("someone who opens the trip later gets what was typed alone, then typing flows", async () => {
    const a = person();
    await settle();
    a.text.insert(0, "roi paid grab 500");
    await settle();
    const b = person(); // says hello: a sends what b lacks
    await settle();
    expect(b.text.toString()).toBe("roi paid grab 500");
    sent = [];
    a.text.insert(a.text.length, "\ngwen paid boat 1200");
    await settle();
    expect(sent).toContain("doc");
    expect(b.text.toString()).toBe("roi paid grab 500\ngwen paid boat 1200");
  });

  it("a page coming back from the background catches up on what it missed", async () => {
    const a = person();
    const b = person();
    await settle();
    setVisibility("hidden"); // both pages share the fake document, so both say "bye": each now thinks it's alone
    // a is alone now, so it sends nothing while typing
    sent = [];
    a.text.insert(0, "louise paid dessert 400");
    await settle();
    expect(sent.filter((e) => e === "doc")).toEqual([]);
    setVisibility("visible"); // b is back: hello, and a answers with the missing edit
    await settle();
    expect(b.text.toString()).toBe("louise paid dessert 400");
    // and a sees b again, so typing flows right away (not only after the 15 s cursor refresh)
    a.text.insert(a.text.length, " (cash)");
    await settle();
    expect(b.text.toString()).toBe("louise paid dessert 400 (cash)");
  });

  it("typing and the cursor it moves go out as one message", async () => {
    const a = person();
    const b = person();
    await settle();
    sent = [];
    a.text.insert(0, "ghee paid taxi 250");
    a.awareness.setLocalStateField("cursor", { at: 18 });
    await settle();
    expect(sent).toEqual(["doc"]);
    expect(b.text.toString()).toBe("ghee paid taxi 250");
    expect(b.awareness.getStates().get(a.doc.clientID)?.cursor).toEqual({ at: 18 });
    // A cursor move alone still goes out on its own
    sent = [];
    a.awareness.setLocalStateField("cursor", { at: 4 });
    await settle();
    expect(sent).toEqual(["cursor"]);
    expect(b.awareness.getStates().get(a.doc.clientID)?.cursor).toEqual({ at: 4 });
  });
});
