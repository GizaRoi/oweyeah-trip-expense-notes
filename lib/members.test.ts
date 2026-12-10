import { describe, expect, it } from "vitest";
import { applyEdits, closestName, commentsOf, excludeEdits, fixLine, renameEdits, splitAllWith, typoEdits, dropMember } from "./members";
import { parseNotes } from "./parse";
import { shares } from "./settle";

const m = (...names: string[]) => names.map((name) => ({ name }));
const four = m("roi", "gwen", "lee", "jan");

describe("renameEdits", () => {
  it("renames whole words in entries, any case, but not in notes, comments or quoted labels", () => {
    const text = ['Lee paid "lee\'s cake" 400 (for lee)', "roi paid grab 500 only roi lee", "# lee's birthday", "leeann paid gas 100"].join("\n");
    const out = applyEdits(text, renameEdits(text, four, ["lee"], "leo"));
    expect(out).toBe(['leo paid "lee\'s cake" 400 (for lee)', "roi paid grab 500 only roi leo", "# lee's birthday", "leeann paid gas 100"].join("\n"));
  });

  it("merges: the old name and its aliases become the new name", () => {
    const members = [...m("roi", "gwen", "lee"), { name: "leeann", aliases: ["ann"] }];
    const text = "leeann paid grab 500\nann paid gas 100 only ann roi";
    expect(applyEdits(text, renameEdits(text, members, ["leeann", "ann"], "lee"))).toBe("lee paid grab 500\nlee paid gas 100 only lee roi");
  });

  it("covers continuation lines of an entry", () => {
    const text = "roi paid dinner 1000\nlee 400";
    expect(applyEdits(text, renameEdits(text, four, ["lee"], "leo"))).toBe("roi paid dinner 1000\nleo 400");
  });
});

describe("excludeEdits", () => {
  const five = [...four, { name: "marco" }];
  const out = (text: string) => applyEdits(text, excludeEdits(text, five, "marco"));

  it("leaves the new member out of everything split with everyone, and nothing else", () => {
    const text = ["roi paid grab 500", "gwen paid dinner 1000 split all", "lee paid gas 300 except jan", "jan paid snacks 200 only roi jan", "roi paid lee 100"].join("\n");
    expect(splitAllWith(text, five, "marco")).toHaveLength(3);
    const after = out(text);
    expect(after).toBe(
      ["roi paid grab 500 except marco", "gwen paid dinner 1000 split all except marco", "lee paid gas 300 except marco jan", "jan paid snacks 200 only roi jan", "roi paid lee 100"].join("\n"),
    );
    for (const e of parseNotes(after, five)) if (e.type === "expense") expect(shares(e.expense).has("marco")).toBe(false);
  });

  it("works with adjustments and comments", () => {
    const after = out("gwen paid dinner 3000, split all, roi half (thx!)");
    expect(after).toBe("gwen paid dinner 3000, roi half (thx!) except marco");
    const [e] = parseNotes(after, five);
    expect(e.type).toBe("expense");
    if (e.type === "expense") {
      expect(shares(e.expense).has("marco")).toBe(false);
      expect(shares(e.expense).get("roi")).toBe(150000);
    }
  });
});

describe("typoEdits and closestName", () => {
  it("finds the closest member", () => {
    expect(closestName("gwn", four)).toBe("gwen");
    expect(closestName("jna", four)).toBe(null); // 2 edits on a short name is too far
    expect(closestName("marko", m("marco", "roi"))).toBe("marco");
    expect(closestName("zzz", four)).toBe(null);
  });
  it("fixes the typo only in that entry", () => {
    const text = "roi paid grab 500 only roi gwn\ngwn paid gas 100";
    const [e] = parseNotes(text, four);
    expect(applyEdits(text, typoEdits(text, e, "gwn", "gwen"))).toBe("roi paid grab 500 only roi gwen\ngwn paid gas 100");
  });
});

describe("dropMember", () => {
  const drop = (text: string, members = four) => {
    const d = dropMember(text, members, "jan");
    return { ...d, text: applyEdits(text, d.edits) };
  };

  it("takes them out of lists and adjustments, and nothing else changes", () => {
    const text = [
      "roi paid villa 1200",
      "roi paid grab 300 only roi gwen jan",
      "gwen paid dinner 1000, split all, jan x2 (birthday)",
      "lee paid boat 900 except jan",
      "lee paid gas 600 split all except jan lee",
      "roi paid snacks 400, jan takes 50% share, gwen 100",
      "# jan might not come",
    ].join("\n");
    const d = drop(text);
    expect(d.blocked).toEqual([]);
    expect(d.shared).toBe(1);
    expect(d.text).toBe(
      [
        "roi paid villa 1200",
        "roi paid grab 300 only roi gwen",
        "gwen paid dinner 1000, split all (birthday)",
        "lee paid boat 900",
        "lee paid gas 600 split all except lee",
        "roi paid snacks 400, gwen 100",
        "# jan might not come",
      ].join("\n"),
    );
    expect(d.changes).toHaveLength(5);
    const three = four.filter((m) => m.name !== "jan");
    for (const e of parseNotes(d.text, three)) expect(e.type).not.toBe("error");
  });

  it("works on a split spread over lines, and on aliases", () => {
    const members = [...m("roi", "gwen", "lee"), { name: "jan", aliases: ["janjan"] }];
    expect(drop("roi paid dinner 1000\njanjan 400\nlee 100", members).text).toBe("roi paid dinner 1000\nlee 100");
  });

  it("blocks what it can't rewrite", () => {
    const text = ["jan paid gas 800", "roi paid grab 300 only jan", "roi paid jan 500", "roi paid jan 500 only gwen"].join("\n");
    const d = drop(text);
    expect(d.edits).toEqual([]);
    expect(d.blocked).toEqual(["jan paid gas 800", "roi paid grab 300 only jan", "roi paid jan 500", "roi paid jan 500 only gwen"]);
  });
});

describe("fixLine", () => {
  const base = { payers: ["roi"], label: "grab", amount: "500", only: [], adjust: [] };
  it("builds a line the parser reads", () => {
    expect(fixLine(base, four).line).toBe("roi paid grab 500");
    const r = fixLine({ ...base, payers: ["roi", "gwen"], only: ["roi", "gwen", "lee"], adjust: [{ name: "lee", value: "x2" }] }, four);
    expect(r.line).toBe("roi gwen paid grab 500 only roi gwen lee lee x2");
    expect(r.entry.type).toBe("expense");
  });
  it("quotes a label only when it has to", () => {
    expect(fixLine({ ...base, label: "dinner with gwen" }, four).line).toBe('roi paid "dinner with gwen" 500');
    expect(fixLine({ ...base, label: "room 204" }, four).line).toBe('roi paid "room 204" 500');
    expect(fixLine({ ...base, label: "grab to mall" }, four).line).toBe("roi paid grab to mall 500");
  });
  it("keeps comments and reports errors", () => {
    expect(fixLine(base, four, commentsOf("roi pd grab (late)\n(again)")).line).toBe("roi paid grab 500 (late) (again)");
    expect(fixLine({ ...base, amount: "" }, four).entry.type).toBe("error");
  });
});
