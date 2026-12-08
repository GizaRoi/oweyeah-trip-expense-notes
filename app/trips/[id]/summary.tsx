"use client";
// Totals, transfers and "Show for", recomputed from the parsed notes on every change.
import { useState } from "react";
import type { Entry } from "@/lib/parse";
import { peso, shares, summarize } from "@/lib/settle";

export function Summary({
  entries,
  members,
  me,
  onFix,
}: {
  entries: Entry[];
  members: string[];
  me: string | null;
  onFix: (at: [line: number, col: number]) => void;
}) {
  const [who, setWho] = useState(me ?? "");
  const expenses = entries.flatMap((e) => (e.type === "expense" ? [e.expense] : []));
  const sum = summarize(expenses, members);
  const errors = entries.filter((e) => e.type === "error");
  const transfers = who ? sum.transfers.filter((t) => t.from === who || t.to === who) : sum.transfers;
  const spent = expenses.filter((x) => x.kind !== "payment");
  const mine = who ? spent.flatMap((x) => (shares(x).get(who) ? [{ x, share: shares(x).get(who)! }] : [])) : [];

  return (
    <section id="summary" className="flex scroll-mt-4 flex-col gap-5 md:min-h-0 md:overflow-y-auto">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold">Settle up</h2>
        <span className="text-muted tabular-nums">Trip total {peso(sum.total)}</span>
      </div>

      {errors.length > 0 && (
        <button onClick={() => onFix(errors[0].at)} className="pill px-4 py-3 text-left text-warn">
          {errors.length} {errors.length === 1 ? "line" : "lines"} not counted. Fix them
        </button>
      )}

      <label className="flex items-center justify-between gap-2">
        <span className="text-muted">Show for</span>
        <select value={who} onChange={(e) => setWho(e.target.value)} className="pill min-h-11 px-4">
          <option value="">Everyone</option>
          {members.map((m) => (
            <option key={m} value={m}>
              {m}
              {m === me ? " (you)" : ""}
            </option>
          ))}
        </select>
      </label>

      <div className="flex flex-col gap-2">
        {transfers.length ? (
          <ul className="flex flex-col gap-2">
            {transfers.map((t) => (
              <li key={`${t.from}-${t.to}`} className="pill flex justify-between px-4 py-3 tabular-nums">
                <span>
                  {t.from} → {t.to}
                </span>
                <span className="font-medium text-accent">{peso(t.amount)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted">{who ? `${who} is even` : "Everyone's even 🎉"}</p>
        )}
        <p className="text-xs text-muted">Transfers are whole pesos. Anything under ₱1 counts as settled.</p>
      </div>

      {who && (
        <div className="flex flex-col gap-2">
          <h3 className="font-medium">
            {who} was in {mine.length} of {spent.length} expenses
          </h3>
          <ul className="flex flex-col gap-1 text-sm tabular-nums">
            {mine.map(({ x, share }, i) => (
              <li key={i} className="flex justify-between gap-2">
                <span className="truncate">{x.label}</span>
                <span>{peso(x.kind === "refund" ? -share : share)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-col gap-2">
        <h3 className="font-medium">Per person{errors.length > 0 && <span className="text-warn"> (incomplete)</span>}</h3>
        <table className="text-sm tabular-nums">
          <thead className="text-muted">
            <tr>
              <th className="text-left font-normal">Member</th>
              <th className="text-right font-normal">Paid</th>
              <th className="text-right font-normal">Share</th>
              <th className="text-right font-normal">Net</th>
            </tr>
          </thead>
          <tbody>
            {sum.people.map((p) => (
              <tr key={p.member} className={p.member === who ? "font-medium" : ""}>
                <td>{p.member}</td>
                <td className="text-right">{peso(p.paid)}</td>
                <td className="text-right">{peso(p.share)}</td>
                <td className="text-right">{peso(p.net)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
