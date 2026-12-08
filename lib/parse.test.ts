// The "Test cases" section of docs/flows.md, case by case. Amounts in pesos.
import { describe, expect, test } from "vitest";
import { checkMemberName, comments, paidTypo, parseNotes } from "./parse";
import { shares } from "./settle";

const members = ["roi", "gwen", "jan", "lee", "shawn"].map((name) => ({ name }));

function parsed(text: string) {
  return parseNotes(text, members);
}

/** The one entry in `text`, read as pesos, or { error }. */
function read(text: string) {
  const es = parsed(text);
  expect(es).toHaveLength(1);
  const e = es[0];
  if (e.type === "note") return "note";
  if (e.type === "error") return { error: e.error };
  const x = e.expense;
  return {
    kind: x.kind,
    label: x.label,
    total: x.total / 100,
    paid: Object.fromEntries(x.payers.map((p) => [p.member, p.amount / 100])),
    shares: Object.fromEntries([...shares(x)].map(([m, v]) => [m, v / 100])),
  };
}

const err = (text: string) => {
  const r = read(text);
  expect(r, text).toHaveProperty("error");
  return (r as { error: string }).error;
};
const all5 = (v: number) => ({ roi: v, gwen: v, jan: v, lee: v, shawn: v });
const except = (out: string, v: number, rest: Record<string, number> = {}) => ({
  ...Object.fromEntries(Object.keys(all5(0)).filter((m) => m !== out).map((m) => [m, v])),
  ...rest,
});

describe("payment part", () => {
  test.each(["roi paid grab 300", "roi paid 300 grab", "roi grab paid 300", "roi grab 300 paid"])("%s", (t) => {
    expect(read(t)).toEqual({ kind: "expense", label: "grab", total: 300, paid: { roi: 300 }, shares: all5(60) });
  });
  test("no label", () => expect(err("roi paid 300")).toMatch(/what this was for/));
  test("no paid → note", () => expect(read("roi grab 300")).toBe("note"));
  test("must start with the payer", () => expect(err("grab roi paid 300")).toMatch(/who paid/));
  test.each([
    ["roi grab paid taxi 300", "grab taxi"],
    ["roi paid 500 for bnb", "bnb"],
    ["roi paid 7-11 150", "7-11"],
    ["roi paid 3000 mt. pulag tour", "mt. pulag tour"],
    ['roi paid "dinner with gwen" 800', "dinner with gwen"],
    ["roi paid “dinner with gwen” 800", "dinner with gwen"],
    ['roi paid "dinner" at mall 800', "dinner at mall"],
  ])("%s → label %s", (t, label) => expect(read(t)).toMatchObject({ label }));
  test("quoted label splits 5 ways", () => expect(read('roi paid "dinner with gwen" 800')).toMatchObject({ shares: all5(160) }));
  test.each([
    "roi grab paid jan 300",
    'roi paid "dinner 800',
    "roi paid room 204 2000",
    "roi paid grab 0",
    "roi paid grab -500",
    "roi grab 300 split all paid",
    "roi paid grab 300 paid",
  ])("%s → ?", (t) => {
    err(t);
  });
  test.each(["roi paid grab ₱ 500", "roi paid grab 500 pesos"])("%s → remove the space", (t) =>
    expect(err(t)).toMatch(/Remove the space/),
  );
  test.each(["20k", "20K", "20,000", "₱20000", "P20000", "p20000", "php20000", "PHP20000", "20000php", "20000p"])(
    "amount %s",
    (a) => expect(read(`roi paid grab ${a}`)).toMatchObject({ total: 20000 }),
  );
  test("1.5k", () => expect(read("roi paid grab 1.5k")).toMatchObject({ total: 1500 }));
  test("499.50", () => expect(read("roi paid grab 499.50")).toMatchObject({ total: 499.5 }));
});

describe("payers and each", () => {
  test.each(["roi and jan paid bnb 2000", "roi jan paid bnb 2000"])("%s", (t) =>
    expect(read(t)).toMatchObject({ total: 2000, paid: { roi: 1000, jan: 1000 }, shares: all5(400) }),
  );
  test("commas", () =>
    expect(read("roi, jan, lee paid 15000 table fee")).toMatchObject({
      label: "table fee",
      paid: { roi: 5000, jan: 5000, lee: 5000 },
      shares: all5(3000),
    }));
  test("stray comma", () => expect(read("roi, jan, paid 15000 table fee")).toMatchObject({ paid: { roi: 7500, jan: 7500 } }));
  test.each(["roi gwen paid beer 500 each", "roi gwen paid 500 each beer", "roi gwen each paid beer 500"])("%s", (t) =>
    expect(read(t)).toMatchObject({ label: "beer", total: 1000, paid: { roi: 500, gwen: 500 }, shares: all5(200) }),
  );
  test("each with one payer", () => expect(err("roi paid beer 500 each")).toMatch(/two or more payers/));
  test("each after a clause", () => err("roi gwen paid beer 500 only roi gwen each"));
});

describe("repayments", () => {
  test("lee paid jan 2739", () =>
    expect(read("lee paid jan 2739")).toEqual({ kind: "payment", label: "", total: 2739, paid: { lee: 2739 }, shares: { jan: 2739 } }));
  test("with label", () => expect(read("lee paid jan 2739 grab")).toMatchObject({ kind: "payment", label: "grab", paid: { lee: 2739 } }));
  test("roi paid gwen 200", () => expect(read("roi paid gwen 200")).toMatchObject({ kind: "payment", paid: { roi: 200 }, shares: { gwen: 200 } }));
  test("two payers divide", () => expect(read("lee jan paid roi 500")).toMatchObject({ paid: { lee: 250, jan: 250 }, shares: { roi: 500 } }));
  test("odd centavo", () => expect(read("lee jan paid roi 500.01")).toMatchObject({ paid: { lee: 250.01, jan: 250 } }));
  test("each", () => expect(read("lee jan paid roi 500 each")).toMatchObject({ paid: { lee: 500, jan: 500 }, shares: { roi: 1000 } }));
  test("joint expense, not a repayment", () =>
    expect(read("lee jan paid 2739 grab")).toMatchObject({ kind: "expense", shares: all5(547.8) }));
  test.each(["lee jan paid 2739", "lee paid lee 500", "lee paid jan gwen 500", "lee paid jan 500 split all"])("%s → ?", (t) => {
    err(t);
  });
});

describe("covering (paid for)", () => {
  test("one", () => expect(read("roi paid for gwen ticket 200")).toMatchObject({ kind: "expense", label: "ticket", shares: { gwen: 200 } }));
  test("two", () => expect(read("roi paid for gwen lee ticket 400")).toMatchObject({ shares: { gwen: 200, lee: 200 } }));
  test("each payer", () =>
    expect(read("roi gwen paid for lee ticket 200 each")).toMatchObject({ total: 400, shares: { lee: 400 } }));
  test("no label", () => expect(err("roi paid for gwen 200")).toMatch(/what this was for/));
  test("two split clauses", () => expect(err("roi paid for gwen ticket 200 except lee")).toMatch(/Two split clauses/));
  test("each with one payer", () => expect(err("roi paid for gwen lee ticket 200 each")).toMatch(/Write the total \(₱400\)/));
});

describe("refunds", () => {
  test.each(["roi refunded bnb 2000", "roi got refund bnb 2000", "roi bnb refund 2000"])("%s", (t) =>
    expect(read(t)).toEqual({ kind: "refund", label: "bnb", total: 2000, paid: { roi: 2000 }, shares: all5(400) }),
  );
  test("split like the original", () =>
    expect(read("roi refunded bnb 2000 only roi gwen lee")).toMatchObject({ shares: { roi: 666.67, gwen: 666.67, lee: 666.66 } }));
  test("member after refund", () => expect(err("roi refunded gwen 200")).toMatch(/Use “paid”/));
  test("paid and refund", () => err("roi paid refund bnb 2000"));
});

describe("who splits (roi paid grab 500)", () => {
  const on = (clause: string) => read(`roi paid grab 500 ${clause}`.trim());
  test.each(["", "split all", "only roi gwen jan lee shawn"])("'%s' → 5 × 100", (c) => expect(on(c)).toMatchObject({ shares: all5(100) }));
  test("only without the payer", () =>
    expect(on("only gwen jan lee shawn")).toMatchObject({ shares: { gwen: 125, jan: 125, lee: 125, shawn: 125 } }));
  test.each(["except lee", "all except lee", "split except lee", "split all except lee"])("%s", (c) =>
    expect(on(c)).toMatchObject({ shares: except("lee", 125) }),
  );
  test.each(["split only roi gwen", "only roi gwen"])("%s", (c) => expect(on(c)).toMatchObject({ shares: { roi: 250, gwen: 250 } }));
  test("largest remainder", () => expect(on("only gwen, lee, jan")).toMatchObject({ shares: { gwen: 166.67, lee: 166.67, jan: 166.66 } }));
  test("two split clauses", () => expect(err("roi paid grab 500 only gwen lee except jan")).toMatch(/Two split clauses/));
  test("unknown name", () => {
    const e = parsed("roi paid grab 500 only marco")[0];
    expect(e).toMatchObject({ type: "error", unknown: "marco" });
  });
});

describe("adjustments (roi paid grab 500)", () => {
  const on = (clause: string) => read(`roi paid grab 500 ${clause}`);
  const sh = (clause: string) => (on(clause) as { shares: Record<string, number> }).shares;
  test("x5", () => expect(sh("gwen x5")).toEqual({ roi: 55.56, gwen: 277.78, jan: 55.56, lee: 55.55, shawn: 55.55 }));
  test.each(["gwen x2", "gwen 2x", "gwen double", "gwen twice"])("%s", (c) =>
    expect(sh(c)).toEqual({ roi: 83.34, gwen: 166.67, jan: 83.33, lee: 83.33, shawn: 83.33 }),
  );
  test("x1.5", () => expect(sh("gwen x1.5")).toEqual({ roi: 90.91, gwen: 136.36, jan: 90.91, lee: 90.91, shawn: 90.91 }));
  test("x0", () => expect(err("roi paid grab 500 gwen x0")).toMatch(/except/));
  test.each(["roi 50%", "roi half", "roi takes 50%", "roi 50% share", "roi 1/2", "roi 2/4"])("%s", (c) =>
    expect(sh(c)).toEqual({ roi: 250, gwen: 62.5, jan: 62.5, lee: 62.5, shawn: 62.5 }),
  );
  test.each(["gwen takes a quarter", "gwen 1/4", "gwen 25%"])("%s", (c) => expect(sh(c)).toEqual(except("gwen", 93.75, { gwen: 125 })));
  test("33.3%", () => expect(sh("gwen 33.3%")).toEqual({ roi: 83.38, gwen: 166.5, jan: 83.38, lee: 83.37, shawn: 83.37 }));
  test("3/4", () => expect(sh("gwen 3/4")).toEqual(except("gwen", 31.25, { gwen: 375 })));
  test.each(["gwen two thirds", "gwen 2/3"])("%s", (c) => expect(sh(c)).toMatchObject({ gwen: 333.33 }));
  test("three quarters", () => expect(sh("gwen three quarters")).toMatchObject({ gwen: 375 }));
  test.each(["gwen 5/4", "gwen 1/1", "gwen 4/4", "gwen 0/2", "gwen 2/0"])("%s → ?", (c) => {
    err(`roi paid grab 500 ${c}`);
  });
  test.each(["gwen 200", "gwen takes 200"])("%s", (c) => expect(sh(c)).toEqual(except("gwen", 75, { gwen: 200 })));
  test("x2 and half", () => expect(sh("gwen x2 jan half")).toEqual({ roi: 50, gwen: 100, jan: 250, lee: 50, shawn: 50 }));
  test("half and half", () => expect(sh("gwen half jan half")).toEqual({ roi: 0, gwen: 250, jan: 250, lee: 0, shawn: 0 }));
  test.each(["gwen half jan 300", "gwen 60% jan 50%"])("%s → over the total", (c) =>
    expect(err(`roi paid grab 500 ${c}`)).toMatch(/more than the total/),
  );
  test("nobody takes the rest", () => expect(err("roi paid grab 500 only gwen gwen 200")).toMatch(/₱300 is left/));
  test("adjusted twice", () => expect(err("roi paid grab 500 gwen 200 gwen x2")).toMatch(/twice/));
  test("weights inside only", () => expect(sh("only gwen lee jan x5")).toEqual({ gwen: 71.43, lee: 71.43, jan: 357.14 }));
  test("adjustment adds the person", () => expect(sh("only gwen jan, lee 100")).toEqual({ gwen: 200, jan: 200, lee: 100 }));
  test("excluded and adjusted", () => expect(err("roi paid grab 500 except lee 500")).toMatch(/excluded and adjusted/));
  test("bare name", () => expect(err("roi paid grab 500 gwen, lee 200")).toMatch(/alone isn't a clause/));
});

describe("adjustments on ₱1,000", () => {
  test("split all lee 500", () =>
    expect(read("roi paid grab 1000 split all lee 500")).toMatchObject({ shares: except("lee", 125, { lee: 500 }) }));
  test("only roi gwen lee 500", () =>
    expect(read("roi paid grab 1000 only roi gwen lee 500")).toMatchObject({ shares: { roi: 250, gwen: 250, lee: 500 } }));
});

describe("punctuation", () => {
  test.each([
    "roi paid 500 grab, split all, gwen x2, jan half",
    "roi paid 500 grab. split all. gwen x2. jan half",
    "roi paid 500 grab; split all; gwen x2; jan half",
    "roi paid 500 grab split all gwen x2 jan half",
  ])("%s", (t) =>
    expect(read(t)).toMatchObject({ label: "grab", shares: { roi: 50, gwen: 100, jan: 250, lee: 50, shawn: 50 } }),
  );
});

describe("entries across lines", () => {
  const kinds = (t: string) => parsed(t).map((e) => (e.type === "error" ? "?" : e.type));
  test("clause on the next line", () => expect(read("roi paid 500 grab\nsplit all")).toMatchObject({ shares: all5(100) }));
  test("adjustment on a third line", () =>
    expect(read("roi paid 500 grab\nsplit all\nlee 200")).toMatchObject({ shares: except("lee", 75, { lee: 200 }) }));
  test("blank line ends the entry", () => {
    expect(kinds("roi paid 500 grab\n\nlee 200")).toEqual(["expense", "?"]);
    expect(parsed("roi paid 500 grab\n\nlee 200")[1]).toMatchObject({ error: "Missing “paid”?" });
  });
  test("after a note", () => expect(kinds("Day 2\nlee 200")).toEqual(["note", "?"]));
  test("paid starts a new entry", () => {
    expect(kinds("roi paid 500 grab. split all\nroi paid 500 grab. split all")).toEqual(["expense", "expense"]);
    expect(kinds("roi paid 500 grab\njan paid 300 sunscreen")).toEqual(["expense", "expense"]);
    expect(kinds("roi paid 500 grab\nlee 200 paid")).toEqual(["expense", "?"]);
  });
  test("name + amount + words", () => expect(kinds("roi paid 500 grab\njan 300 sunscreen")).toEqual(["expense", "?"]));
  test.each(["Day 2", "jan room 204", "# lee 2 bags", "# roi paid 500 grab", "room #204 is ours"])("%s → note", (t) =>
    expect(kinds(t)).toEqual(["note"]),
  );
  test("# line under an entry", () => {
    const es = parsed("roi paid 500 grab\n# lee 200");
    expect(es.map((e) => e.type)).toEqual(["expense", "note"]);
    expect(es[0]).toMatchObject({ from: 0, to: 0 });
  });
  test("orphan clause", () => expect(kinds("Day 2\nsplit all")).toEqual(["note", "?"]));
  test("line numbers", () =>
    expect(parsed("Day 1\nroi paid 500 grab\nsplit all\n\nnice").map((e) => [e.from, e.to])).toEqual([[0, 0], [1, 2], [4, 4]]));
  test("aliases and capitals", () => {
    const es = parseNotes("Leeann paid Grab 500", [...members.filter((m) => m.name !== "lee"), { name: "lee", aliases: ["leeann"] }]);
    expect(es[0]).toMatchObject({ type: "expense", expense: { payers: [{ member: "lee" }], label: "Grab" } });
  });
});

describe("comments ( … )", () => {
  test("end of a line", () => expect(read("roi paid grab 500 (airport run, jan was late)")).toMatchObject({ label: "grab", total: 500 }));
  test("touching a word", () => expect(read("shawn paid 4000 extra jaeger, lee 1/2 (lakas uminom)")).toMatchObject({ label: "extra jaeger" }));
  test("in the middle", () => expect(read("roi paid (sorry late) grab 500")).toMatchObject({ label: "grab", total: 500 }));
  test("unclosed runs to the end", () => expect(read("roi paid grab 500 (airport")).toMatchObject({ label: "grab", total: 500 }));
  test("nested", () => expect(read("roi paid grab 500 (a (b) c) split all")).toMatchObject({ shares: all5(100) }));
  test("# is plain text", () => {
    expect(read("roi paid room #204 2000")).toMatchObject({ label: "room #204", total: 2000 });
    expect(read("roi paid room #vip 2000")).toMatchObject({ label: "room #vip" });
  });
  test("( inside quotes is text", () => expect(read('roi paid "dinner (bday)" 800')).toMatchObject({ label: "dinner (bday)" }));
  test("commenting out the amount", () => expect(err("roi paid grab (500)")).toMatch(/Add the amount/));
  test("never fills a missing label", () => expect(err("roi paid 500 (lakas)")).toMatch(/what this was for/));
  test("on a continuation line", () =>
    expect(read("roi paid 500 grab\nsplit all (jan wasn't there)\nlee 200")).toMatchObject({ shares: except("lee", 75, { lee: 200 }) }));
  test("a line that's only a comment is a note", () => expect(read("(rest day)")).toBe("note"));
  test("entry text keeps the comment", () =>
    expect(parsed("roi paid grab 500 (airport)")[0]).toMatchObject({ text: "roi paid grab 500 (airport)" }));
  test("positions", () => {
    expect(comments("a (b) c (d")).toEqual([[2, 5], [8, 10]]);
    expect(comments('"x (y)" z')).toEqual([]);
  });
});

describe("member names", () => {
  test("space becomes _", () => expect(checkMemberName("jan paolo", [])).toEqual({ name: "jan_paolo" }));
  test.each(["All", "each", "refund", "500", "x2", "1/2", "50%", "₱500", "20k"])("%s is blocked", (n) =>
    expect(checkMemberName(n, []).error).toBeTruthy(),
  );
  test("duplicate", () => expect(checkMemberName("Lee", ["lee"]).error).toMatch(/already/));
});

describe("cursor for a fix: the end of the wrong word, or where the missing piece goes", () => {
  const at = (text: string) => {
    const e = parsed(text).find((x) => x.type === "error");
    return e?.type === "error" ? e.at : null;
  };
  test.each([
    ["roi paid 300", [0, 12]], // no label: after the amount
    ["roi paid grab", [0, 13]], // no amount: after the label
    ["roi 300 taxi", [0, 3]], // missing paid: after the payer
    ["roi paid grab 300 400", [0, 21]], // first problem only: the second amount
    ["roi paid (x) 300", [0, 16]], // comments don't shift columns
    ["roi paid grab 300\nsplit all, gwen x0", [1, 18]], // on the line with the problem
    ["roi paid “grab” 300 roi", [0, 23]], // smart quotes keep columns
    ["roi paid grab 300 only", [0, 22]], // nobody listed
    ["  split all", [0, 2]], // stray clause: start of its first word
    ["roi paid grab 300 4", [0, 19]], // two amounts: after the second one
    ["roi paid grab 300, gwen 400", [0, 27]], // shares over the total: end of the entry
  ])("%s → %j", (text, pos) => expect(at(text)).toEqual(pos));

  // The leftmost problem first, so fixing in order leads to `roi paid grab 300`.
  test.each([
    ["marco paid grab paid 300", "Add marco as a member?", [0, 5]],
    ["roi paid grab paid 300", "“paid” is written twice", [0, 18]],
    ["roi paid grab 300 400 paid", "Two amounts: keep one", [0, 21]],
    ["roi paid 300 each", "“each” needs two or more payers", [0, 3]],
    ["lee paid jan 500 paid", "“paid” is written twice", [0, 21]],
    ["roi paid grab 300 split all refund", "Use either “paid” or “refund”, not both", [0, 34]],
  ])("%s → %s", (text, error, pos) => {
    const e = parsed(text)[0];
    expect(e.type === "error" && [e.error, e.at]).toEqual([error, pos]);
  });
});

describe("paid typos (fixed in the editor when the word ends)", () => {
  test.each([
    ["roi pays", 4],
    ["roi pay", 4],
    ["roi payed", 4],
    ["Roi piad", 4],
    ["roi & gwen pd", 11],
    ["roi, gwen and jan payd", 18],
  ])("%s → starts at %i", (before, at) => expect(paidTypo(before, members)).toBe(at));
  test.each([
    "roi said", // a real word, not on the list
    "marco pays", // not a member
    "pays", // no payer
    "roi paid grab pays", // not right after the payers
    "# roi pays", // a forced note
    "roi (pays", // in a comment
    'roi "pays', // in a quote
    "roi pa", // still typing
  ])("%s → left alone", (before) => expect(paidTypo(before, members)).toBeNull());
});

describe("& and unknown names", () => {
  test("& is and", () => expect(read("roi & gwen paid grab 300")).toMatchObject({ paid: { roi: 150, gwen: 150 } }));
  test("& in a label stays", () => expect(read("roi paid rice & beans 300")).toMatchObject({ label: "rice & beans" }));
  test("unknown name after split all", () => expect(err("roi paid grab 300 split all marco")).toBe("Add marco as a member?"));
});

describe("lines under an entry: how the line starts decides", () => {
  const types = (text: string) => parsed(text).map((e) => (e.type === "error" ? e.error : e.type));
  test("a typo later in a clause line stays with its entry", () =>
    expect(types("roi paid grab 500\nonly gwen marco")).toEqual(["Add marco as a member?"]));
  test("same with an adjustment", () => expect(types("roi paid grab 500\nsplit all, marco 2")).toEqual(["Add marco as a member?"]));
  test("cursor on the clause line", () => {
    const e = parsed("roi paid grab 500\nonly gwen marco")[0];
    expect(e.type === "error" && e.at).toEqual([1, 15]);
  });
  test.each([
    ["roi paid grab 500\nDay 2", ["expense", "note"]],
    ["roi paid grab 500\njan room 204", ["expense", "note"]],
    ["roi paid grab 500\njan 300 sunscreen", ["expense", "Missing “paid”?"]],
    ["roi paid grab 500. split all\njan paid grab 300", ["expense", "expense"]],
  ])("%j", (text, out) => expect(types(text)).toEqual(out));
});
describe("name + value under an entry, not a member: a note, with a question", () => {
  const warn = (text: string) => parsed(text).map((e) => (e.type === "note" ? (e.warn ?? "note") : e.type));
  test.each([
    ["roi paid grab 500\nmarco 200", ["expense", "Note, or a split for “marco”?"]],
    ["roi paid grab 500\nDay 2", ["expense", "Note, or a split for “Day”?"]],
    ["roi paid grab 500\n\nmarco 200", ["expense", "note"]], // after a blank line: plainly a note
    ["roi paid grab 500\n# marco 200", ["expense", "note"]], // marked as a note
    ["roi paid grab 500\nDay two of the trip", ["expense", "note"]], // no value after the word
  ])("%j", (text, out) => expect(warn(text)).toEqual(out));
});
