// Notepad text → entries, following "Note grammar" in docs/flows.md. Pure; the Test cases section there is the spec.
import { largestRemainder, peso, type Expense } from "./settle";

export interface Member {
  name: string;
  aliases?: string[];
}

interface Base {
  from: number; // first line, 0-based
  to: number; // last line
  text: string;
}
export type Entry =
  | (Base & { type: "note"; warn?: string })
  | (Base & { type: "expense"; expense: Expense })
  | (Base & { type: "error"; error: string; at: [line: number, col: number]; unknown?: string });

export const RESERVED = new Set(
  "paid refund refunded got and each for split all only except takes share a one two three half quarter quarters third thirds double twice triple".split(
    " ",
  ),
);

const SPLIT_WORDS = new Set(["split", "all", "only", "except"]);
const VERBS = new Set(["paid", "refund", "refunded"]);
const CURRENCY = new Set(["₱", "php", "p", "peso", "pesos"]);
const FRACTIONS: Record<string, number> = { half: 2, third: 3, thirds: 3, quarter: 4, quarters: 4 };
const COUNTS: Record<string, number> = { a: 1, one: 1, two: 2, three: 3 };
const WEIGHT_WORDS: Record<string, number> = { double: 2, twice: 2, triple: 3 };
const AMOUNT = /^(₱|php|p)?(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?(k)?(php|p)?$/;
const WEIGHT = /^x(\d+(?:\.\d+)?)$|^(\d+(?:\.\d+)?)x$/;
const PERCENT = /^(\d+(?:\.\d+)?)%$/;
const FRACTION = /^(\d+)\/(\d+)$/;

interface Tok {
  raw: string; // as typed, kept for labels
  w: string; // lowercase, surrounding , ; . removed
  quoted?: boolean;
  line: number; // where it was typed, so an error can put the cursor on it
  start: number;
  end: number;
}

type Value = { weight: number } | { fixed: number } | { ratio: [number, number] };

function tokenize(line: string, n = 0): Tok[] {
  const out: Tok[] = [];
  // An unclosed quote runs to the end of the line.
  for (const m of line.replace(/[“”]/g, '"').matchAll(/"([^"]*)"?|(\S+)/g)) {
    const at = { line: n, start: m.index, end: m.index + m[0].length };
    if (m[1] !== undefined) out.push({ raw: m[1], w: m[1].toLowerCase(), quoted: true, ...at });
    else {
      const w = m[2] === "&" ? "and" : m[2].toLowerCase().replace(/^[,;.]+|[,;.]+$/g, ""); // "roi & gwen" = "roi and gwen"
      if (w) out.push({ raw: m[2], w, ...at });
    }
  }
  return out;
}

/** Where the comments are: `(…)` outside quotes, nested ones included. An unclosed `(` runs to the end of the line. */
export function comments(line: string): [start: number, end: number][] {
  const out: [number, number][] = [];
  let quoted = false;
  let depth = 0;
  let from = 0;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (depth === 0 && (c === '"' || c === "“" || c === "”")) quoted = !quoted;
    else if (!quoted && c === "(" && depth++ === 0) from = i;
    else if (!quoted && c === ")" && depth > 0 && --depth === 0) out.push([from, i + 1]);
  }
  if (depth > 0) out.push([from, line.length]);
  return out;
}

/** The line with its comments blanked out (same length, so positions still match). */
const withoutComments = (line: string) =>
  comments(line).reduce((s, [a, b]) => s.slice(0, a) + " ".repeat(b - a) + s.slice(b), line);

/** Centavos, negative for "-500", or null if the word isn't an amount. */
function amount(w: string | undefined): number | null {
  if (!w) return null;
  if (w.startsWith("-")) {
    const a = amount(w.slice(1));
    return a === null ? null : -a;
  }
  const m = AMOUNT.exec(w);
  if (!m || (m[1] && m[5])) return null;
  return Math.round(parseFloat(m[2].replace(/,/g, "") + (m[3] ?? "")) * (m[4] ? 1000 : 1) * 100);
}

/** "33.3" → [333, 1000] so percents stay exact. */
function ratioOf(num: string, scale: number): [number, number] {
  const dec = num.split(".")[1]?.length ?? 0;
  return [Math.round(parseFloat(num) * 10 ** dec), scale * 10 ** dec];
}

/** A value after a member name (`x2`, `50%`, `half`, `1/2`, `200`, with optional `takes`). An error string if it's a bad value. */
function readValue(t: Tok[], i: number): { v: Value | string; j: number } | null {
  let j = i;
  if (t[j]?.w === "takes") j++;
  const tok = t[j];
  if (!tok || tok.quoted) return null;
  const w = tok.w;
  const a = amount(w);
  if (a !== null) return { v: a > 0 ? { fixed: a } : "Amounts must be more than 0", j: j + 1 };
  let m = WEIGHT.exec(w);
  if (m || w in WEIGHT_WORDS) {
    const x = m ? parseFloat(m[1] ?? m[2]) : WEIGHT_WORDS[w];
    return { v: x > 0 ? { weight: x } : "x0 leaves them out: use “except” instead", j: j + 1 };
  }
  if ((m = PERCENT.exec(w))) {
    const r = ratioOf(m[1], 100);
    const end = t[j + 1]?.w === "share" ? j + 2 : j + 1;
    return { v: r[0] > 0 && r[0] <= r[1] ? { ratio: r } : "Use a percent from 1 to 100", j: end };
  }
  if ((m = FRACTION.exec(w))) {
    const [n, d] = [+m[1], +m[2]];
    return { v: n > 0 && n < d ? { ratio: [n, d] } : "Use a fraction under 1, like 1/2", j: j + 1 };
  }
  const count = COUNTS[w];
  const fw = count ? t[j + 1]?.w : w;
  if (fw && fw in FRACTIONS) {
    const n = count ?? 1;
    return { v: n < FRACTIONS[fw] ? { ratio: [n, FRACTIONS[fw]] } : "Use a fraction under 1", j: count ? j + 2 : j + 1 };
  }
  return null;
}

const isValueWord = (w: string) =>
  amount(w) !== null || WEIGHT.test(w) || PERCENT.test(w) || FRACTION.test(w) ||
  w in WEIGHT_WORDS || w in FRACTIONS || w in COUNTS || w === "takes" || w === "share";

/** at: [line, column] of the likely fix: the end of the wrong word, or where the missing piece goes. */
type At = [line: number, col: number];
type Fail = { error: string; at: At; unknown?: string };
const fail = (error: string, at: At, unknown?: string): Fail => ({ error, at, unknown });
const looksLikeName = (w: string) => /^[\p{L}_][\p{L}\p{N}_]*$/u.test(w) && !RESERVED.has(w);

function parseExpense(t: Tok[], lookup: Map<string, string>, order: string[]): Expense | Fail {
  const mem = (k: number) => (t[k] && !t[k].quoted ? lookup.get(t[k].w) : undefined);
  const isVerb = (k: number) => !t[k].quoted && VERBS.has(t[k].w);
  const v = t.findIndex((_, k) => isVerb(k));
  const end = (k: number): At => {
    const x = t[Math.min(Math.max(k, 0), t.length - 1)];
    return [x.line, x.end];
  };
  const last = end(t.length - 1);
  const verbs = t.filter((x) => !x.quoted && VERBS.has(x.w)).map((x) => x.w);
  const kind = verbs[0] === "paid" ? "expense" : "refund";
  // A second verb is checked where it's read, so an earlier problem (an unknown payer) is reported first.
  const extraVerb = (k: number) => kind === "expense" || t[k].w === "paid";
  const twice = (k: number) =>
    fail(kind === "expense" && t[k].w === "paid" ? "“paid” is written twice" : "Use either “paid” or “refund”, not both", end(k));

  // Payers: the member names at the start.
  const payers: string[] = [];
  let i = 0;
  for (; i < t.length; i++) {
    const m = mem(i);
    if (m) {
      if (!payers.includes(m)) payers.push(m);
    } else if (!(t[i].w === "and" && payers.length)) break;
  }
  if (!payers.length) {
    const first = t[0];
    if (!first.quoted && looksLikeName(first.w) && !t.slice(0, v).some((_, k) => mem(k)))
      return fail(`Add ${first.w} as a member?`, end(0), first.w);
    return fail("Start with who paid", [t[0].line, t[0].start]);
  }

  const payee = verbs[0] === "paid" ? mem(v + 1) : undefined;
  if (kind === "refund" && mem(v + 1)) return fail("Use “paid” for paying someone back", end(v));

  // Repayment, fixed order: <payers> paid <payee> <amount> [label] [each]
  if (payee) {
    if (t.slice(i, v).some((x) => x.w !== "each")) return fail("Write a repayment as: lee paid jan 500", end(i));
    if (payers.includes(payee)) return fail("Someone can't pay themselves", end(v + 1));
    let each = t.slice(i, v).length > 0;
    let amt: number | null = null;
    const label: string[] = [];
    for (let k = v + 2; k < t.length; k++) {
      const x = t[k];
      if (!x.quoted) {
        if (VERBS.has(x.w)) return twice(k);
        if (mem(k) || SPLIT_WORDS.has(x.w)) return fail("A repayment goes to one person, with no split", end(k));
        if (x.w === "each") {
          each = true;
          continue;
        }
        const a = amount(x.w);
        if (a !== null) {
          if (amt !== null) return fail("Two amounts: keep one", end(k));
          if (a <= 0) return fail("Amounts must be more than 0", end(k));
          amt = a;
          continue;
        }
        if (CURRENCY.has(x.w) && (amount(t[k - 1]?.w) !== null || amount(t[k + 1]?.w) !== null))
          return fail("Remove the space in the amount", end(k));
      }
      label.push(x.raw);
    }
    if (each && payers.length < 2) return fail("“each” needs two or more payers", end(i - 1));
    if (amt === null) return fail("Add the amount", last);
    const total = each ? amt * payers.length : amt;
    const paid = each ? payers.map(() => amt) : largestRemainder(amt, payers.map(() => 1));
    return {
      kind: "payment",
      label: cleanLabel(label),
      total,
      payers: payers.map((member, k) => ({ member, amount: paid[k] })),
      split: [{ member: payee, fixed: total }],
    };
  }

  // Payment part: paid, label and amount in any order, until the first clause.
  let k = i;
  let amt: number | null = null;
  let each = false;
  let eachAt = 0;
  let verbSeen = false;
  let cover: string[] | null = null;
  const label: string[] = [];
  while (k < t.length) {
    const x = t[k];
    if (!x.quoted) {
      if (SPLIT_WORDS.has(x.w)) break;
      const m = mem(k);
      if (m && readValue(t, k + 1)) break; // a name with a value starts a clause
      if (VERBS.has(x.w)) {
        if (verbSeen && extraVerb(k)) return twice(k);
        verbSeen = true;
        k++;
        continue;
      }
      if (x.w === "each") {
        each = true;
        eachAt = k;
        k++;
        continue;
      }
      if (x.w === "got" && kind === "refund") {
        k++;
        continue;
      }
      if (x.w === "for") {
        k++;
        const list: string[] = [];
        for (let n = mem(k); n && !readValue(t, k + 1); n = mem(k)) {
          list.push(n);
          k++;
          if (t[k]?.w === "and" && mem(k + 1)) k++;
        }
        if (list.length) cover = list; // otherwise "for" is just filler before the label
        continue;
      }
      if (m) return fail(`“${x.w}” alone isn't a clause: write “only ${x.w} …”, or quote the label`, end(k));
      const a = amount(x.w);
      if (a !== null) {
        if (amt !== null) return fail("Two amounts: keep one", end(k));
        if (a <= 0) return fail("Amounts must be more than 0", end(k));
        amt = a;
        k++;
        continue;
      }
      if (CURRENCY.has(x.w) && (amount(t[k - 1]?.w) !== null || amount(t[k + 1]?.w) !== null))
        return fail("Remove the space in the amount", end(k));
    }
    label.push(x.raw);
    k++;
  }
  if (!verbSeen) return fail(`“${verbs[0]}” goes before the split`, end(v));
  if (each && payers.length < 2 && !cover) return fail("“each” needs two or more payers", end(i - 1));
  const name = cleanLabel(label);
  if (!name) return fail("Add what this was for", end(k - 1));
  if (amt === null) return fail("Add the amount", end(k - 1));
  if (each && payers.length < 2) {
    return fail(`“each” means each payer paid that amount. Write the total (${peso(amt * cover!.length)})`, end(eachAt));
  }

  // Clauses: who splits, and adjustments.
  let mode: "all" | "only" | "except" | null = null;
  let clauses = cover ? 1 : 0;
  const listed: string[] = [];
  const excluded: string[] = [];
  const adj = new Map<string, Value>();
  const clause = (m: typeof mode) => {
    mode = m;
    return ++clauses > 1;
  };
  while (k < t.length) {
    const x = t[k];
    const w = x.quoted ? "" : x.w;
    const next = t[k + 1]?.w;
    if (w === "split") {
      if (next && SPLIT_WORDS.has(next) && next !== "split") k++;
      else if (clause("all")) return fail("Two split clauses: keep one", end(k));
      else k++;
      continue;
    }
    if (w === "all" || w === "only" || w === "except") {
      const m = w === "all" && next === "except" ? "except" : w;
      if (clause(m)) return fail("Two split clauses: keep one", end(k));
      k += w === "all" && next === "except" ? 2 : 1;
      continue;
    }
    if (VERBS.has(w)) return verbSeen && extraVerb(k) ? twice(k) : fail(`“${w}” goes before the split`, end(k));
    if (w === "each") return fail("“each” goes with the amount, before the split", end(k));
    const m = mem(k);
    const val = readValue(t, k + 1);
    if (m) {
      if (val) {
        if (typeof val.v === "string") return fail(val.v, end(val.j - 1));
        if (mode === "except") return fail(`${m} is excluded and adjusted: pick one`, end(k));
        if (adj.has(m)) return fail(`${m} is adjusted twice`, end(k));
        adj.set(m, val.v);
        k = val.j;
      } else if (mode === "only") {
        if (!listed.includes(m)) listed.push(m);
        k++;
      } else if (mode === "except") {
        excluded.push(m);
        k++;
      } else if (mode === "all") k++;
      else return fail(`“${m}” alone isn't a clause: write “only ${m} …”`, end(k));
      continue;
    }
    if (looksLikeName(w) && (val || mode)) return fail(`Add ${w} as a member?`, end(k), w);
    return fail(`Didn't understand “${x.raw}”`, end(k));
  }

  const base = cover ?? (mode === "only" ? listed : mode === "except" ? order.filter((m) => !excluded.includes(m)) : [...order]);
  for (const m of adj.keys()) {
    if (excluded.includes(m)) return fail(`${m} is excluded and adjusted: pick one`, last);
    if (!base.includes(m)) base.push(m); // an adjustment adds the person
  }
  if (!base.length) return fail("Who splits this?", last);

  const total = each ? amt * payers.length : amt;
  const paid = each ? payers.map(() => amt) : largestRemainder(amt, payers.map(() => 1));
  const split = base.map((member) => {
    const a = adj.get(member);
    if (!a) return { member };
    if ("weight" in a) return { member, weight: a.weight };
    if ("fixed" in a) return { member, fixed: a.fixed };
    return { member, fixed: Math.floor((2 * total * a.ratio[0] + a.ratio[1]) / (2 * a.ratio[1])) }; // rounded
  });
  const fixed = split.reduce((s, p) => s + (p.fixed ?? 0), 0);
  if (fixed > total) return fail("The shares add up to more than the total", last);
  if (fixed < total && split.every((p) => p.fixed !== undefined))
    return fail(`${peso(total - fixed)} is left with nobody to take it`, last);

  return {
    kind,
    label: name,
    total,
    payers: payers.map((member, n) => ({ member, amount: paid[n] })),
    split,
  };
}

const cleanLabel = (words: string[]) => words.join(" ").replace(/[,;.\s]+$/, "").trim();

/**
 * The line starts like a clause (`split all`, `lee 200`, `only gwen jan`). Only the start decides,
 * so a typo later in the line (`only gwen marco`) stays with its entry and shows as `?`, instead of silently dropping off.
 */
function isClauseLine(t: Tok[], lookup: Map<string, string>): boolean {
  if (!t.length || t[0].quoted) return false;
  const first = t[0].w;
  if (SPLIT_WORDS.has(first)) return true;
  if (!lookup.has(first) || readValue(t, 1) === null) return false;
  // `jan 300 sunscreen` is a missing "paid" (a label follows), not Jan's share.
  const third = t[2];
  const clauseWord = (x: Tok) => !x.quoted && (SPLIT_WORDS.has(x.w) || lookup.has(x.w) || x.w === "and" || isValueWord(x.w));
  return !(amount(t[1].w) !== null && third && !clauseWord(third));
}

/** Splits the notepad into entries and notes. Members are matched by name or alias, any capitalization. */
export function parseNotes(text: string, members: Member[]): Entry[] {
  const lookup = new Map<string, string>();
  for (const m of members) for (const n of [m.name, ...(m.aliases ?? [])]) lookup.set(n.toLowerCase(), m.name);
  const order = members.map((m) => m.name);

  const out: Entry[] = [];
  let cur: { from: number; to: number; lines: string[]; toks: Tok[] } | null = null;
  const flush = () => {
    if (!cur) return;
    const r = parseExpense(cur.toks, lookup, order);
    const base = { from: cur.from, to: cur.to, text: cur.lines.join("\n") };
    out.push("error" in r ? { ...base, type: "error", ...r } : { ...base, type: "expense", expense: r });
    cur = null;
  };

  text.split(/\r?\n/).forEach((line, n) => {
    const one = (e: Partial<Entry> & { type: Entry["type"] }) => out.push({ from: n, to: n, text: line, ...e } as Entry);
    if (line.trimStart().startsWith("#")) {
      flush();
      return one({ type: "note" });
    }
    const t = tokenize(withoutComments(line), n);
    if (!t.length) {
      flush();
      if (line.trim()) one({ type: "note" }); // a line that's only a comment
      return;
    }
    if (t.some((x) => !x.quoted && VERBS.has(x.w))) {
      flush();
      cur = { from: n, to: n, lines: [line], toks: t };
      return;
    }
    const clauseLine = isClauseLine(t, lookup);
    if (cur && clauseLine) {
      cur.to = n;
      cur.lines.push(line);
      cur.toks.push(...t);
      return;
    }
    const under = cur !== null;
    flush();
    if (lookup.has(t[0].w) && amount(t[1]?.w) !== null) return one({ type: "error", error: "Missing “paid”?", at: [n, t[0].end] });
    if (clauseLine) return one({ type: "error", error: "This line isn't under an expense", at: [n, t[0].start] });
    // `marco 200` under an entry: a split with a typo'd name, or a note like `Day 2`? Still a note, but ask.
    if (under && !t[0].quoted && looksLikeName(t[0].w) && readValue(t, 1))
      return one({ type: "note", warn: `Note, or a split for “${t[0].raw}”?` });
    one({ type: "note" });
  });
  flush();
  return out;
}

// Misspellings of "paid" that the editor fixes as you type. Explicit, so "said" or "raid" are never touched.
const PAID_TYPOS = new Set("pay pays payed payd piad apid padi paud oaid psid paidd pd pid".split(" "));

/**
 * The column where a misspelled "paid" starts in `before` (a line up to the cursor), or null.
 * Only right after the payers (`roi pays`, `roi & gwen payed`), never in a comment, a quote or a # line.
 */
export function paidTypo(before: string, members: Member[]): number | null {
  if (before.trimStart().startsWith("#")) return null;
  const names = new Set(members.flatMap((m) => [m.name, ...(m.aliases ?? [])].map((n) => n.toLowerCase())));
  const t = tokenize(withoutComments(before));
  const word = t.at(-1);
  if (!word || word.quoted || word.end !== before.length || !PAID_TYPOS.has(word.w)) return null;
  const payers = t.slice(0, -1);
  if (!payers.length || !names.has(payers[0].w) || !payers.every((x) => !x.quoted && (names.has(x.w) || x.w === "and")))
    return null;
  return word.start;
}

/** Member form: a space becomes `_`. Returns the name, or an error. */
export function checkMemberName(input: string, taken: string[]): { name: string; error?: string } {
  const name = input.trim().replace(/\s+/g, "_");
  const w = name.toLowerCase();
  if (!name) return { name, error: "Add a name" };
  if (RESERVED.has(w)) return { name, error: `“${name}” is a keyword, try a nickname` };
  if (amount(w) !== null || amount(w.slice(1)) !== null || WEIGHT.test(w) || PERCENT.test(w) || FRACTION.test(w) || !looksLikeName(w))
    return { name, error: "Use letters for a name" };
  if (taken.some((x) => x.toLowerCase() === w)) return { name, error: `${name} is already a member` };
  return { name };
}
