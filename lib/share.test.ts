import { describe, expect, it } from "vitest";
import { parseNotes } from "./parse";
import { linkText, summaryText } from "./share";

const members = ["roi", "gwen", "lee", "jan"];
const now = new Date("2026-12-08T07:40:00Z"); // 3:40 PM in Manila
const text = (notes: string, gcash = {}) =>
  summaryText({ title: "BnB", url: "https://x/s/abc", entries: parseNotes(notes, members.map((name) => ({ name }))), members, gcash, now });

describe("summaryText", () => {
  it("has the header, expenses, transfers with GCash, and the link", () => {
    expect(text("roi paid grab 400\n# a note", { roi: "09171234567" })).toBe(
      [
        "BnB, utang summary",
        "As of Dec 8, 3:40 PM (trip ongoing, may still change)",
        "",
        "grab ₱400 (roi paid)",
        "",
        "SETTLE UP",
        "gwen → roi ₱100 (GCash 09171234567)",
        "lee → roi ₱100 (GCash 09171234567)",
        "jan → roi ₱100 (GCash 09171234567)",
        "",
        "Latest numbers: https://x/s/abc",
      ].join("\n"),
    );
  });

  it("cuts expenses after 10 lines but never transfers", () => {
    const notes = Array.from({ length: 13 }, (_, i) => `${members[i % 4]} paid item${i} ${(i + 1) * 100}`).join("\n");
    const out = text(notes);
    expect(out).toContain("item9 ");
    expect(out).not.toContain("item10 ");
    expect(out).toContain("+3 more at the link");
    const settle = out.split("SETTLE UP\n")[1].split("\n\n")[0].split("\n");
    expect(settle.length).toBeGreaterThan(0);
    expect(settle.every((l) => l.includes("→"))).toBe(true);
  });

  it("says when everyone's even, and leaves repayments out of the expenses", () => {
    const out = text("roi paid grab 400\ngwen paid roi 100\nlee paid roi 100\njan paid roi 100");
    expect(out).toContain("SETTLE UP\nEveryone's even");
    expect(out.match(/paid\)/g)).toHaveLength(1);
  });
});

it("drops the ongoing warning once the trip is archived", () => {
  const out = summaryText({ title: "BnB", url: "u", entries: [], members, gcash: {}, now, archived: true });
  expect(out.split("\n")[1]).toBe("As of Dec 8, 3:40 PM");
});

it("linkText", () => {
  expect(linkText("BnB", "https://x/s/abc")).toBe("Check our expense log for BnB: https://x/s/abc");
});
