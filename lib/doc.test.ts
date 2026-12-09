import { describe, expect, it } from "vitest";
import * as Y from "yjs";
import { fromBase64, fromBytea, toBase64, toBytea, unsaved } from "./doc";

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
