// The one-line "how it was read" text under an entry.
import type { Entry } from "./parse";
import { peso, shares } from "./settle";

export function chip(e: Entry, everyone: number): string | null {
  if (e.type === "note") return null;
  if (e.type === "error") return `? ${e.error}`;
  const x = e.expense;
  const who = x.payers.map((p) => p.member).join(" & ");
  const s = [...shares(x)];
  if (x.kind === "payment") return x.payers.map((p) => `${p.member} → ${s[0][0]} ${peso(p.amount)}`).join(" · ");
  // "5 × ₱100" only when everyone splits evenly; otherwise name who owes what.
  const same = s.length === everyone && s.every(([, v]) => v === s[0][1]);
  const parts = same ? `${s.length} × ${peso(s[0][1])}` : s.map(([m, v]) => `${m} ${peso(v)}`).join(" · ");
  return `${who} ${x.kind === "refund" ? "got back" : "paid"} ${peso(x.total)} “${x.label}” · ${parts}`;
}
