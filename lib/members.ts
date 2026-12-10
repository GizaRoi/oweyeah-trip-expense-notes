// Text rewrites for member changes and fixes. Pure: they return edits, so the same code changes the editor (CodeMirror)
// and the server's copy of the notes (Y.Text) without replacing the whole text under someone who is typing.
import { comments, parseNotes, RESERVED, type Entry, type Member } from "./parse";
import { shares } from "./settle";

/** Replace text[from, to) with insert. Offsets are in the original text; edits are sorted and don't overlap. */
export type Edit = { from: number; to: number; insert: string };

export function applyEdits(text: string, edits: Edit[]) {
  return [...edits].reverse().reduce((s, e) => s.slice(0, e.from) + e.insert + s.slice(e.to), text);
}

const lineStarts = (text: string) => {
  const out = [0];
  for (let i = 0; i < text.length; i++) if (text[i] === "\n") out.push(i + 1);
  return out;
};

/** The line with comments and quoted labels blanked out (same length), so names in them are left alone. */
function mask(line: string) {
  const s = comments(line).reduce((s, [a, b]) => s.slice(0, a) + " ".repeat(b - a) + s.slice(b), line);
  return s.replace(/[“”]/g, '"').replace(/"[^"]*"?/g, (q) => " ".repeat(q.length));
}

const WORD = /[\p{L}\p{N}_]+/gu;

/** Every whole-word `names` (any capitalization) in the given lines becomes `to`, outside comments and quotes. */
function replaceInLines(text: string, lines: number[], names: string[], to: string): Edit[] {
  const find = new Set(names.map((n) => n.toLowerCase()));
  const starts = lineStarts(text);
  const all = text.split("\n");
  return lines.flatMap((n) =>
    [...mask(all[n]).matchAll(WORD)]
      .filter((m) => find.has(m[0].toLowerCase()))
      .map((m) => ({ from: starts[n] + m.index, to: starts[n] + m.index + m[0].length, insert: to })),
  );
}

const entryLines = (entries: Entry[], keep: (e: Entry) => boolean) =>
  entries.filter(keep).flatMap((e) => Array.from({ length: e.to - e.from + 1 }, (_, i) => e.from + i));

/** Rename (or merge): `names` become `to` in every entry (not in notes, comments or quoted labels). */
export function renameEdits(text: string, members: Member[], names: string[], to: string): Edit[] {
  return replaceInLines(text, entryLines(parseNotes(text, members), (e) => e.type !== "note"), names, to);
}

/** A typo'd name in one entry becomes the right one. */
export function typoEdits(text: string, entry: Entry, typo: string, to: string): Edit[] {
  return replaceInLines(text, entryLines([entry], () => true), [typo], to);
}

/** Expenses that `name` (just added to `members`) is in without being named: the ones split with everyone. */
export function splitAllWith(text: string, members: Member[], name: string) {
  return parseNotes(text, members).filter(
    (e): e is Extract<Entry, { type: "expense" }> =>
      e.type === "expense" && e.expense.kind !== "payment" && shares(e.expense).has(name) && !e.expense.payers.some((p) => p.member === name),
  );
}

/**
 * Leaves `name` out of every expense split with everyone: adds them to an `except` list, or adds `except <name>`.
 * Each change is checked by parsing it again; a line it can't change safely is left as is.
 */
export function excludeEdits(text: string, members: Member[], name: string): Edit[] {
  const starts = lineStarts(text);
  const all = text.split("\n");
  return splitAllWith(text, members, name).flatMap((e) => {
    const lines = all.slice(e.from, e.to + 1);
    const at = (i: number, col: number, len: number, insert: string): Edit => ({ from: starts[e.from + i] + col, to: starts[e.from + i] + col + len, insert });
    const end = at(lines.length - 1, lines.at(-1)!.length, 0, ` except ${name}`);
    // Tries, in order: add to an `except` list; `all` → `all except`; drop `split all` and add `except` at the end
    // (adjustments can't follow `except`); add `except` at the end.
    const tries: Edit[][] = [];
    lines.forEach((l, i) => {
      const words = [...mask(l).matchAll(WORD)];
      words.forEach((m, k) => {
        const w = m[0].toLowerCase();
        if (w === "except") tries.unshift([at(i, m.index + m[0].length, 0, ` ${name}`)]);
        if (w === "all") {
          tries.push([at(i, m.index + m[0].length, 0, ` except ${name}`)]);
          const split = words[k - 1]?.[0].toLowerCase() === "split" ? words[k - 1] : m;
          const after = /^[,;]?\s*/.exec(l.slice(m.index + m[0].length))![0].length; // "split all, " goes with its comma
          tries.push([at(i, split.index, m.index + m[0].length + after - split.index, ""), end]);
        }
      });
    });
    tries.push([end]);
    const entryText = lines.join("\n");
    const offset = starts[e.from];
    for (const edits of tries) {
      const changed = applyEdits(entryText, edits.map((x) => ({ ...x, from: x.from - offset, to: x.to - offset })));
      const [r, ...rest] = parseNotes(changed, members);
      if (!rest.length && r.type === "expense" && !shares(r.expense).has(name) && r.expense.total === e.expense.total) return edits;
    }
    return [];
  });
}

/** How many entries use `name` (paying, splitting or being paid), to block removing them. */
export function uses(text: string, members: Member[], name: string) {
  return parseNotes(text, members).filter((e) => e.type === "expense" && (shares(e.expense).has(name) || e.expense.payers.some((p) => p.member === name))).length;
}

/** The member a typo most likely meant: within 1 edit (2 for names of 5+ letters), closest first. */
export function closestName(word: string, members: Member[]): string | null {
  const w = word.toLowerCase();
  let best: [number, string] | null = null;
  for (const m of members)
    for (const n of [m.name, ...(m.aliases ?? [])]) {
      const d = distance(w, n.toLowerCase());
      if (d <= (Math.max(w.length, n.length) >= 5 ? 2 : 1) && (!best || d < best[0])) best = [d, m.name];
    }
  return best?.[1] ?? null;
}

function distance(a: string, b: string) {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}

export type Fix = { payers: string[]; label: string; amount: string; only: string[]; adjust: { name: string; value: string }[] };

/**
 * The fix sheet's form as one line the parser reads. The label is quoted only if it needs to be.
 * `keep`: the old entry's comments, kept at the end. Returns the line and how it parses.
 */
export function fixLine(f: Fix, members: Member[], keep = ""): { line: string; entry: Entry } {
  const label = f.label.trim().replace(/"/g, "");
  const build = (l: string) =>
    [
      f.payers.join(" "),
      "paid",
      l,
      f.amount.trim(),
      f.only.length ? `only ${f.only.join(" ")}` : "",
      ...f.adjust.filter((a) => a.value.trim()).map((a) => `${a.name} ${a.value.trim()}`),
      keep,
    ]
      .filter(Boolean)
      .join(" ");
  const read = (line: string) => {
    const r = parseNotes(line, members);
    return { line, entry: r.length === 1 ? r[0] : { from: 0, to: 0, text: line, type: "error" as const, error: "Check the fields", at: [0, 0] as [number, number] } };
  };
  const words = label.toLowerCase().split(/\s+/);
  const plain = label && !words.some((w) => RESERVED.has(w) || /\d/.test(w) || members.some((m) => [m.name, ...(m.aliases ?? [])].some((n) => n.toLowerCase() === w)));
  const bare = read(build(label));
  if (plain && bare.entry.type === "expense" && bare.entry.expense.label === label) return bare;
  return read(build(label ? `"${label}"` : ""));
}

/** The comments in an entry's text, to keep them when the fix sheet rewrites it. */
export const commentsOf = (text: string) =>
  text
    .split("\n")
    .flatMap((l) => comments(l).map(([a, b]) => l.slice(a, b)))
    .join(" ");
