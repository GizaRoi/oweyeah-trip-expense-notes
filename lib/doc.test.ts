import { describe, expect, it } from "vitest";
import * as Y from "yjs";
import { compact, fromBase64, fromBytea, savedSince, toBase64, toBytea, unsaved } from "./doc";

const docWith = (text: string) => {
  const d = new Y.Doc();
  d.getText("notes").insert(0, text);
  return d;
};

describe("bytea", () => {
  it("round-trips", () => {
    const u = new Uint8Array([0, 1, 15, 16, 255]);
    expect(toBytea(u)).toBe("\\x00010f10ff");
    expect(fromBytea(toBytea(u))).toEqual(u);
  });
});

describe("base64", () => {
  it("round-trips, including updates bigger than one chunk", () => {
    const big = Uint8Array.from({ length: 100_000 }, (_, i) => i % 256);
    expect(fromBase64(toBase64(big))).toEqual(big);
    const u = Y.encodeStateAsUpdate(docWith("roi paid grab 600"));
    expect(fromBase64(toBase64(u))).toEqual(u);
  });
});

describe("unsaved", () => {
  it("is null when the phone has nothing new", () => {
    const d = docWith("roi paid grab 600");
    expect(unsaved(d, Y.encodeStateAsUpdate(d))).toBeNull();
  });

  it("finds new text", () => {
    const d = docWith("roi paid grab 600");
    const server = Y.encodeStateAsUpdate(d);
    d.getText("notes").insert(0, "x");
    const diff = unsaved(d, server)!;
    const s = new Y.Doc();
    Y.applyUpdate(s, Y.mergeUpdates([server, diff]));
    expect(s.getText("notes").toString()).toBe("xroi paid grab 600");
  });

  it("finds a delete on its own", () => {
    const d = docWith("roi paid grab 600");
    const server = Y.encodeStateAsUpdate(d);
    d.getText("notes").delete(0, 4);
    const diff = unsaved(d, server)!;
    expect(diff).not.toBeNull();
    const s = new Y.Doc();
    Y.applyUpdate(s, Y.mergeUpdates([server, diff]));
    expect(s.getText("notes").toString()).toBe("paid grab 600");
  });

  it("ignores what only the server has", () => {
    const d = docWith("a");
    const other = new Y.Doc();
    Y.applyUpdate(other, Y.encodeStateAsUpdate(d));
    other.getText("notes").insert(1, "b");
    expect(unsaved(d, Y.encodeStateAsUpdate(other))).toBeNull();
  });
});

// Just enough of PostgREST for savedSince and compact: filters, order, select after write, a unique snapshot per trip.
type R = Record<string, unknown>;
function fakeDb() {
  const tables: Record<string, R[]> = { trip_doc_updates: [], trip_doc_snapshots: [] };
  let nextId = 1;
  const db = {
    tables,
    beforeUpdate: () => {},
    beforeRows: async () => {},
    save(trip: string, u: Uint8Array, created_at = "2026-01-01T00:00:00Z") {
      tables.trip_doc_updates.push({ id: nextId++, trip_id: trip, update: toBytea(u), created_at });
    },
    from(table: string) {
      const filters: ((r: R) => boolean)[] = [];
      let op: "select" | "update" | "insert" | "delete" = "select";
      let patch: R = {};
      const q = {
        select: () => q,
        eq: (c: string, v: unknown) => (filters.push((r) => r[c] === v), q),
        gt: (c: string, v: number) => (filters.push((r) => (r[c] as number) > v), q),
        lte: (c: string, v: number) => (filters.push((r) => (r[c] as number) <= v), q),
        order: () => q,
        update: (p: R) => ((op = "update"), (patch = p), q),
        insert: (p: R) => ((op = "insert"), (patch = p), q),
        delete: () => ((op = "delete"), q),
        run() {
          if (op === "update") db.beforeUpdate();
          const rows = tables[table];
          const hit = rows.filter((r) => filters.every((f) => f(r)));
          if (op === "insert") {
            if (rows.some((r) => r.trip_id === patch.trip_id)) return { error: { code: "23505" }, data: null };
            rows.push({ ...patch });
            return { error: null, data: [patch] };
          }
          if (op === "update") hit.forEach((r) => Object.assign(r, patch));
          if (op === "delete") tables[table] = rows.filter((r) => !hit.includes(r));
          return { error: null, data: hit.map((r) => ({ ...r })).sort((a, b) => (a.id as number) - (b.id as number)) };
        },
        maybeSingle: async () => ({ error: null, data: q.run().data![0] ?? null }),
        then: (ok: (v: unknown) => unknown) =>
          (op === "select" && table === "trip_doc_updates" ? db.beforeRows() : Promise.resolve()).then(() => ok(q.run())),
      };
      return q;
    },
  };
  return db;
}

describe("savedSince and compact", () => {
  // Someone types `lines` lines, each saved as its own row, like the notepad does.
  const type = (db: ReturnType<typeof fakeDb>, d: Y.Doc, lines: number, created_at?: string) => {
    for (let i = 0; i < lines; i++) {
      const before = Y.encodeStateVector(d);
      d.getText("notes").insert(d.getText("notes").length, `line ${i}\n`);
      db.save("t", Y.encodeStateAsUpdate(d, before), created_at);
    }
  };
  const fresh = async (db: ReturnType<typeof fakeDb>) => {
    const d = new Y.Doc();
    Y.applyUpdate(d, (await savedSince(db, "t", 0)).update);
    return d.getText("notes").toString();
  };

  it("folds old rows into the snapshot, deletes them, and loads the same text", async () => {
    const db = fakeDb();
    const writer = new Y.Doc();
    type(db, writer, 150);
    expect(await compact(db, "t", "2026-06-01T00:00:00Z")).toBe(true);
    expect(db.tables.trip_doc_updates).toHaveLength(0);
    expect(db.tables.trip_doc_snapshots[0].upto_id).toBe(150);
    expect(await fresh(db)).toBe(writer.getText("notes").toString());
  });

  it("keeps rows newer than the cutoff, and skips when there's little to fold", async () => {
    const db = fakeDb();
    const writer = new Y.Doc();
    type(db, writer, 120);
    type(db, writer, 5, "2026-12-01T00:00:00Z");
    expect(await compact(db, "t", "2026-06-01T00:00:00Z", 200)).toBe(false);
    expect(await compact(db, "t", "2026-06-01T00:00:00Z")).toBe(true);
    expect(db.tables.trip_doc_updates.map((r) => r.id)).toEqual([121, 122, 123, 124, 125]);
    expect(await fresh(db)).toBe(writer.getText("notes").toString());
  });

  it("a device behind the snapshot catches up to the same text", async () => {
    const db = fakeDb();
    const writer = new Y.Doc();
    type(db, writer, 10);
    const phone = new Y.Doc();
    const first = await savedSince(db, "t", 0);
    Y.applyUpdate(phone, first.update);
    // The phone goes offline; meanwhile lots is typed and compacted away, then a little more.
    type(db, writer, 200);
    await compact(db, "t", "2026-06-01T00:00:00Z");
    type(db, writer, 3, "2026-12-01T00:00:00Z");
    const back = await savedSince(db, "t", first.lastId);
    Y.applyUpdate(phone, back.update);
    expect(phone.getText("notes").toString()).toBe(writer.getText("notes").toString());
    expect(back.lastId).toBe(213);
    // Up to date: asking again brings nothing new and no snapshot.
    expect((await savedSince(db, "t", back.lastId)).rows).toBe(0);
  });

  it("never writes an older snapshot over a newer one", async () => {
    const db = fakeDb();
    const writer = new Y.Doc();
    type(db, writer, 150);
    await compact(db, "t", "2026-06-01T00:00:00Z");
    type(db, writer, 150);
    // Another compaction writes its snapshot between this one's read and write: this one's write must miss.
    db.beforeUpdate = () => void (db.tables.trip_doc_snapshots[0].upto_id = 999);
    expect(await compact(db, "t", "2026-06-01T00:00:00Z")).toBe(false);
    expect(db.tables.trip_doc_updates).toHaveLength(150);
    expect(db.tables.trip_doc_snapshots[0].upto_id).toBe(999);
  });

  it("reads again when a compaction lands between reading the snapshot and the rows", async () => {
    const db = fakeDb();
    const writer = new Y.Doc();
    type(db, writer, 10);
    const phone = new Y.Doc();
    const first = await savedSince(db, "t", 0);
    Y.applyUpdate(phone, first.update);
    type(db, writer, 200);
    db.beforeRows = async () => {
      db.beforeRows = async () => {};
      await compact(db, "t", "2026-06-01T00:00:00Z");
    };
    Y.applyUpdate(phone, (await savedSince(db, "t", first.lastId)).update);
    expect(db.tables.trip_doc_updates).toHaveLength(0);
    expect(phone.getText("notes").toString()).toBe(writer.getText("notes").toString());
  });
});
