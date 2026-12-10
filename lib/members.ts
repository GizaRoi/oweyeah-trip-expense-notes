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

export type Drop = {
  edits: Edit[];
  changes: { before: string; after: string }[]; // lines rewritten to leave them out
  blocked: string[]; // lines that can't be: they paid, `only <name>`, a repayment, a `?` line
  shared: number; // expenses split with everyone they were in: others' shares go up
};

/**
 * Takes `name` out of the notes before removing them: out of `only` and `except` lists, and their adjustments
 * (`jan x2`, `jan 50%`, `jan 200`). Each entry is rewritten only if it then reads the same (payers, amount, label)
 * with the same people minus them; otherwise it's listed in `blocked` for the user to change.
 */
export function dropMember(text: string, members: Member[], name: string): Drop {
  const me = members.find((m) => m.name === name);
  const words = new Set([name, ...(me?.aliases ?? [])].map((n) => n.toLowerCase()));
  const rest = members.filter((m) => m.name !== name);
  const restNames = new Set(rest.flatMap((m) => [m.name, ...(m.aliases ?? [])]).map((n) => n.toLowerCase()));
  const starts = lineStarts(text);
  const all = text.split("\n");
  const out: Drop = { edits: [], changes: [], blocked: [], shared: 0 };

  for (const e of parseNotes(text, members)) {
    if (e.type === "note") continue;
    const lines = all.slice(e.from, e.to + 1);
    // Every masked word of the entry, with its line, so a removal never touches comments or quoted labels.
    const ws = lines.flatMap((l, i) => [...mask(l).matchAll(WORD)].map((m) => ({ i, a: m.index, b: m.index + m[0].length, w: m[0].toLowerCase() })));
    const hits = ws.flatMap((w, k) => (words.has(w.w) ? [k] : []));
    const inShares = e.type === "expense" && shares(e.expense).has(name);
    if (!hits.length) {
      if (inShares) out.shared++;
      continue;
    }
    const x = e.type === "expense" ? e.expense : null;
    if (!x || x.payers.some((p) => p.member === name) || x.kind === "payment" || hits.length > 3) {
      out.blocked.push(e.text);
      continue;
    }
    const want = [...shares(x).keys()].filter((m) => m !== name).sort().join();
    // Per mention: drop the name, maybe with `except`/`only` (and `split`) before it and up to 3 value words after it.
    const options = hits.map((k) => {
      const o: [number, number][] = [];
      for (let pre = 0; pre <= 2; pre++)
        for (let post = 0; post <= 3; post++) {
          const from = k - pre, to = k + post;
          if (from < 0 || to >= ws.length || ws[from].i !== ws[to].i) continue;
          if (pre && !["except", "only"].includes(ws[k - 1].w)) continue;
          if (pre === 2 && ws[k - 2].w !== "split") continue;
          // Don't leave `except` or `only` with nobody after it.
          if (!pre && ["except", "only"].includes(ws[k - 1]?.w) && !restNames.has(ws[to + 1]?.w)) continue;
          o.push([from, to]);
        }
      return o;
    });
    const cut = (spans: [number, number][]) => {
      const ls = [...lines];
      for (const [from, to] of [...spans].sort((p, q) => q[0] - p[0])) {
        const l = ls[ws[from].i];
        let a = ws[from].a;
        while (a > 0 && /\s/.test(l[a - 1])) a--;
        if (a > 0 && l[a - 1] === ",") a--; // the comma that separated it goes too
        ls[ws[from].i] = l.slice(0, a) + l.slice(ws[to].b);
      }
      return ls.filter((l, i) => l.trim() || !lines[i].trim()); // a split line left empty goes, so the entry stays one
    };
    let best: string[] | null = null;
    let bestCut = Infinity;
    const pick = (k: number, spans: [number, number][]) => {
      if (k < options.length) return options[k].forEach((o) => pick(k + 1, [...spans, o]));
      if (spans.some((p, i) => spans.some((q, j) => i !== j && p[0] <= q[1] && q[0] <= p[1]))) return;
      const ls = cut(spans);
      const size = lines.join("\n").length - ls.join("\n").length;
      if (size >= bestCut) return;
      const [r, ...more] = parseNotes(ls.join("\n"), rest);
      if (more.length || r?.type !== "expense") return;
      const y = r.expense;
      const same = y.kind === x.kind && y.total === x.total && y.label === x.label && JSON.stringify(y.payers) === JSON.stringify(x.payers);
      if (same && want && [...shares(y).keys()].sort().join() === want) [best, bestCut] = [ls, size];
    };
    pick(0, []);
    const fixed = best as string[] | null;
    if (!fixed) {
      out.blocked.push(e.text);
      continue;
    }
    out.edits.push({ from: starts[e.from], to: starts[e.to] + all[e.to].length, insert: fixed.join("\n") });
    out.changes.push({ before: e.text, after: fixed.join("\n") });
  }
  return out;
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
