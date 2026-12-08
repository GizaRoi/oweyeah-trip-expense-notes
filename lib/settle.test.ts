import { describe, expect, test } from "vitest";
import { parseNotes } from "./parse";
import { balances, largestRemainder, peso, settle, summarize, type Expense } from "./settle";

const names = ["roi", "gwen", "jan", "lee", "shawn"];
const expenses = (text: string) =>
  parseNotes(text, names.map((name) => ({ name }))).flatMap((e) => (e.type === "expense" ? [e.expense] : []));
const bal = (text: string) => Object.fromEntries([...balances(expenses(text), names)].map(([m, v]) => [m, v / 100]));
const plan = (text: string) => settle(balances(expenses(text), names)).map((t) => `${t.from}→${t.to} ${t.amount / 100}`);

describe("largestRemainder", () => {
  test("sums exactly", () => expect(largestRemainder(100, [1, 1, 1])).toEqual([34, 33, 33]));
  test("weights", () => expect(largestRemainder(50000, [1, 5, 1, 1, 1])).toEqual([5556, 27778, 5556, 5555, 5555]));
  test("zero total", () => expect(largestRemainder(0, [1, 1])).toEqual([0, 0]));
});

describe("balances", () => {
  test("expense", () => expect(bal("roi paid grab 500")).toEqual({ roi: 400, gwen: -100, jan: -100, lee: -100, shawn: -100 }));
  test("repayment moves debt", () => expect(bal("lee paid jan 2739")).toEqual({ roi: 0, gwen: 0, jan: -2739, lee: 2739, shawn: 0 }));
  test("refund counts in reverse", () =>
    expect(bal("roi refunded bnb 2000")).toEqual({ roi: -1600, gwen: 400, jan: 400, lee: 400, shawn: 400 }));
  test("always sums to zero", () => {
    const b = bal("roi paid grab 1000 gwen 33.3%\njan lee paid bnb 4321.17\nshawn paid gwen 99.99");
    expect(Object.values(b).reduce((a, x) => a + Math.round(x * 100), 0)).toBe(0);
  });
});

describe("settle", () => {
  test("everyone pays the payer", () =>
    expect(plan("roi paid grab 500")).toEqual(["gwen→roi 100", "jan→roi 100", "lee→roi 100", "shawn→roi 100"]));
  test("exact matches first", () => {
    const b = new Map([["a", -70000], ["b", -30000], ["c", 50000], ["d", 30000], ["e", 20000]]);
    expect(settle(b)).toEqual([
      { from: "b", to: "d", amount: 30000 },
      { from: "a", to: "c", amount: 50000 },
      { from: "a", to: "e", amount: 20000 },
    ]);
  });
  test("whole pesos, nobody off by ₱1 or more", () => {
    const b = balances(expenses("roi paid grab 1000 only roi gwen jan"), names);
    const t = settle(b);
    for (const x of t) expect(x.amount % 100).toBe(0);
    const after = new Map(b);
    for (const x of t) {
      after.set(x.from, after.get(x.from)! + x.amount);
      after.set(x.to, after.get(x.to)! - x.amount);
    }
    for (const v of after.values()) expect(Math.abs(v)).toBeLessThan(100);
  });
  test("under ₱1 counts as settled", () => expect(settle(new Map([["a", -99], ["b", 99]]))).toEqual([]));
  test("paying the plan settles the trip", () => {
    const notes = "roi paid grab 1000 only roi gwen jan\njan lee paid bnb 4321.17";
    const lines = settle(balances(expenses(notes), names)).map((t) => `${t.from} paid ${t.to} ${t.amount / 100}`);
    expect(lines.length).toBeGreaterThan(0);
    expect(settle(balances(expenses([notes, ...lines].join("\n")), names))).toEqual([]);
  });
  test("nothing to settle", () => expect(settle(new Map())).toEqual([]));
});

describe("summarize", () => {
  test("total skips repayments, refunds subtract", () => {
    const s = summarize(expenses("roi paid grab 500\nlee paid roi 100\nroi refunded bnb 200"), names);
    expect(s.total).toBe(30000);
    expect(s.people.find((p) => p.member === "roi")).toMatchObject({ paid: 30000, share: 10000 + 10000 - 4000 });
  });
  test("a repayment of ₱1 shows as a ₱1 transfer back", () => {
    const e: Expense = { kind: "payment", label: "", total: 100, payers: [{ member: "a", amount: 100 }], split: [{ member: "b", fixed: 100 }] };
    expect(summarize([e], ["a", "b"]).transfers).toEqual([{ from: "b", to: "a", amount: 100 }]);
  });
});

test("peso", () => {
  expect(peso(273900)).toBe("₱2,739");
  expect(peso(49950)).toBe("₱499.50");
  expect(peso(-40000)).toBe("−₱400");
});
