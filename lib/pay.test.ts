import { describe, expect, it } from "vitest";
import { parseNotes } from "./parse";
import { appendText, lineRange, normalizeGcash, parsePesos, paymentLine } from "./pay";

describe("parsePesos", () => {
  it("reads plain amounts", () => {
    expect(parsePesos("2739")).toBe(273900);
    expect(parsePesos("2,739.50")).toBe(273950);
    expect(parsePesos("₱ 2739.5")).toBe(273950);
    expect(parsePesos("PHP2739")).toBe(273900);
  });
  it("rejects anything else", () => {
    for (const s of ["", "0", "0.00", "-5", "1e3", "12.345", "abc", "12..3", "1234567890"]) expect(parsePesos(s), s).toBeNull();
  });
});

describe("normalizeGcash", () => {
  it("accepts PH mobile numbers in common forms", () => {
    for (const s of ["09171234567", "0917 123 4567", "0917-123-4567", "+639171234567", "639171234567", "+63 917 123 4567"])
      expect(normalizeGcash(s), s).toBe("09171234567");
  });
  it("rejects others", () => {
    for (const s of ["0917123456", "091712345678", "08171234567", "+6309171234567", "0917abc4567", ""]) expect(normalizeGcash(s), s).toBeNull();
  });
});

describe("paymentLine", () => {
  const when = new Date("2026-12-09T07:40:00Z"); // 3:40 PM in Manila
  it("is a repayment the parser reads, with the time as a comment", () => {
    const line = paymentLine("lee", "jan", 273900, when);
    expect(line).toBe("lee paid jan 2739 (Dec 9, 3:40 PM)");
    const [e] = parseNotes(line, [{ name: "lee" }, { name: "jan" }]);
    expect(e).toMatchObject({ type: "expense", expense: { kind: "payment", total: 273900 } });
  });
  it("keeps centavos", () => expect(paymentLine("lee", "jan", 273950, when)).toMatch(/^lee paid jan 2739\.50 /));
});

describe("appendText and lineRange", () => {
  it("puts the line on its own line", () => {
    expect(appendText("", "x")).toBe("x");
    expect(appendText("a\n", "x")).toBe("x");
    expect(appendText("a", "x")).toBe("\nx");
  });
  it("finds the whole line to remove, with one line break", () => {
    const cut = (t: string, l: string) => {
      const r = lineRange(t, l);
      return r && t.slice(0, r[0]) + t.slice(r[1]);
    };
    expect(cut("a\nlee paid jan 5\nb", "lee paid jan 5")).toBe("a\nb");
    expect(cut("a\nlee paid jan 5", "lee paid jan 5")).toBe("a");
    expect(cut("lee paid jan 5\nb", "lee paid jan 5")).toBe("b");
    expect(cut("lee paid jan 5", "lee paid jan 5")).toBe("");
    expect(cut("a\nlee paid jan 50", "lee paid jan 5")).toBeNull(); // whole lines only
  });
});
