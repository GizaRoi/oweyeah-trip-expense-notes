// "Share to GC" text: plain (GC apps don't render markdown), in the format people already write by hand. See docs/flows.md, Flow 4.
import type { Entry } from "./parse";
import { peso, summarize } from "./settle";

const MAX_EXPENSES = 10;

export function linkText(title: string, url: string) {
  return `Check our expense log for ${title}: ${url}`;
}

/** A snapshot of the summary. Expenses are cut after 10 lines, transfers never. */
export function summaryText(o: { title: string; url: string; entries: Entry[]; members: string[]; gcash: Record<string, string | null | undefined>; now: Date; archived?: boolean }) {
  const expenses = o.entries.flatMap((e) => (e.type === "expense" ? [e.expense] : []));
  const spent = expenses.filter((x) => x.kind !== "payment");
  const { transfers } = summarize(expenses, o.members);
  const asOf = o.now.toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Manila" });
  const lines = spent
    .slice(0, MAX_EXPENSES)
    .map((x) => `${x.label} ${peso(x.total)} (${x.kind === "refund" ? "refund" : `${x.payers.map((p) => p.member).join(", ")} paid`})`);
  if (spent.length > MAX_EXPENSES) lines.push(`+${spent.length - MAX_EXPENSES} more at the link`);
  const settle = transfers.length
    ? transfers.map((t) => `${t.from} → ${t.to} ${peso(t.amount)}${o.gcash[t.to] ? ` (GCash ${o.gcash[t.to]})` : ""}`)
    : ["Everyone's even"];
  return [
    `${o.title}, utang summary`,
    `As of ${asOf}${o.archived ? "" : " (trip ongoing, may still change)"}`,
    "",
    ...(lines.length ? [...lines, ""] : []),
    "SETTLE UP",
    ...settle,
    "",
    `Latest numbers: ${o.url}`,
  ].join("\n");
}
