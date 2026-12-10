// The quiet typing hint: the next likely piece of a line, shown grey after a pause. Pure, so it's tested.
import { comments, type Member } from "./parse";

/**
 * What to add after `before` (the line up to the cursor, at its end), or null:
 * a member name being typed (`gw` → `en`), or `paid` after the payers (`roi and gwen ` → `paid`, `roi pa` → `id`).
 * Never in a `#` line, an open comment or an open quote.
 */
export function hint(before: string, members: Member[]): string | null {
  if (!before.trim() || before.trimStart().startsWith("#")) return null;
  const cs = comments(before);
  if (cs.some(([, b]) => b === before.length && before[b - 1] !== ")")) return null; // typing inside a comment
  if ((before.replace(/[“”]/g, '"').match(/"/g)?.length ?? 0) % 2) return null; // inside a quoted label
  const plain = cs.reduce((s, [a, b]) => s.slice(0, a) + " ".repeat(b - a) + s.slice(b), before);

  const names = new Map(members.flatMap((m) => [m.name, ...(m.aliases ?? [])].map((n) => [n.toLowerCase(), m.name] as const)));
  const words = plain.split(/[\s,;]+/).map((w) => (w === "&" ? "and" : w.toLowerCase()));
  const typing = /\S$/.test(plain) ? words.pop()! : "";
  const done = words.filter(Boolean);
  const payersOnly = done.length > 0 && done.every((w) => names.has(w) || w === "and") && names.has(done[0]);

  if (!typing) return payersOnly ? "paid" : null;
  if (payersOnly && "paid".startsWith(typing) && typing !== "paid") return "paid".slice(typing.length);
  if (typing.length < 2 || names.has(typing)) return null;
  const found = [...new Set(members.map((m) => m.name).filter((n) => n.toLowerCase().startsWith(typing)))];
  return found.length === 1 ? found[0].slice(typing.length) : null;
}
