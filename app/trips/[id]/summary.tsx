"use client";
// Totals, transfers and "Show for", recomputed from the parsed notes on every change.
// With `pay`: tap a transfer for how to pay, Mark as paid on your own, and Confirm payments made to you.
import { useState } from "react";
import type { PayDetails, Payment } from "@/app/pay/server";
import { calm, Glow } from "@/app/motion";
import { ConfirmPayment, MarkPaid, PayTo } from "@/app/pay/ui";
import type { Entry } from "@/lib/parse";
import { peso, shares, summarize } from "@/lib/settle";

/** A group in the summary. Pills inside get the soft field tint (globals.css), so they still read as buttons. */
export const CARD = "flex flex-col gap-4 rounded-3xl bg-surface p-4 shadow-sm";

/** token: the link of the member you are (null: you can see how to pay, but not act). */
export type Pay = { token: string | null; details: PayDetails; payments: Payment[] };

export function Summary({
  entries,
  members,
  me,
  onFix,
  fixed = false,
  pay,
  actions,
  children,
}: {
  actions?: React.ReactNode; // end of the first card (Share to GC and such)
  children?: React.ReactNode; // after the cards, inside the scrolling column
  entries: Entry[];
  members: string[];
  me: string | null;
  onFix?: (at: [line: number, col: number]) => void;
  fixed?: boolean; // a personal link: always shown for `me`, no picker
  pay?: Pay;
}) {
  const [who, setWho] = useState(me ?? "");
  const [open, setOpen] = useState("");
  const [closing, setClosing] = useState("");
  // Opening a card is instant to React (the CSS unfolds it); closing waits for the fold to play.
  function toggle(key: string) {
    if (open !== key) return setOpen(key);
    if (calm()) return setOpen("");
    setClosing(key);
    setTimeout(() => {
      setOpen((o) => (o === key ? "" : o));
      setClosing("");
    }, 200);
  }
  // Payment lines in the notes, with what Mark as paid stored about them (receipt, confirmed), matched by their exact text.
  const used = new Set<string>();
  const paidLines = entries.flatMap((e) => {
    if (e.type !== "expense" || e.expense.kind !== "payment") return [];
    const row = pay?.payments.find((p) => p.line === e.text && !used.has(p.id));
    if (row) used.add(row.id);
    return [{ from: e.expense.payers[0]?.member ?? "", to: e.expense.split[0]?.member ?? "", amount: e.expense.total, row }];
  });
  const paidShown = who ? paidLines.filter((p) => p.from === who || p.to === who) : paidLines;
  const expenses = entries.flatMap((e) => (e.type === "expense" ? [e.expense] : []));
  const sum = summarize(expenses, members);
  const errors = entries.filter((e) => e.type === "error");
  const shown = who ? sum.transfers.filter((t) => t.from === who || t.to === who) : sum.transfers;
  // What you owe comes first, biggest first; the rest keep their order.
  const owe = shown.filter((t) => me && t.from === me).sort((a, b) => b.amount - a.amount);
  const transfers = [...owe, ...shown.filter((t) => !owe.includes(t))];
  const spent = expenses.filter((x) => x.kind !== "payment");
  const mine = who ? spent.flatMap((x) => (shares(x).get(who) ? [{ x, share: shares(x).get(who)! }] : [])) : [];

  return (
    // Desktop: the column reaches into the page's right padding, so its scrollbar sits at the edge, clear of the cards.
    <section id="summary" className="flex scroll-mt-4 flex-col gap-5 md:-mr-4 md:min-h-0 md:overflow-y-auto md:pr-4">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold">Settle up</h2>
        <span className="text-muted tabular-nums">Trip total {peso(sum.total)}</span>
      </div>

      {/* Three cards: what to pay (and act on), the breakdown, then the caller's own (how people pay you). */}
      <div className={CARD}>
      {errors.length > 0 && onFix && (
        <button onClick={() => onFix(errors[0].at)} className="pill px-4 py-3 text-left text-warn">
          {errors.length} {errors.length === 1 ? "line" : "lines"} not counted. Fix them
        </button>
      )}

      {!fixed && (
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
      )}

      <div className="flex flex-col gap-2">
        {transfers.length ? (
          <ul className="flex flex-col gap-2">
            {transfers.map((t) => {
              const key = `${t.from}-${t.to}`;
              const mine = !!pay?.token && t.from === me;
              return (
                // Opened, it's a tall card: a pill's full rounding would turn it into an oval.
                <li key={key} className={`rise pill flex flex-col ${t.from === me ? "pill-mine" : ""} ${open === key ? "rounded-3xl!" : ""}`}>
                  <button
                    type="button"
                    disabled={!pay}
                    aria-expanded={open === key}
                    onClick={() => toggle(key)}
                    className="flex min-h-12 items-center justify-between gap-2 px-4 py-3 text-left tabular-nums"
                  >
                    <span>{t.from === me ? `You owe ${t.to}` : t.to === me ? `${t.from} owes you` : `${t.from} → ${t.to}`}</span>
                    <span className="flex items-center gap-1.5">
                      <span className="font-medium text-accent">
                        <Glow value={t.amount}>{peso(t.amount)}</Glow>
                      </span>
                      {pay && (
                        // Says the row opens (to how to pay). Points up while open.
                        <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className={`text-muted transition-transform ${open === key ? "rotate-180" : ""}`}>
                          <path d="M6 9l6 6 6-6" />
                        </svg>
                      )}
                    </span>
                  </button>
                  {pay && open === key && (
                    <div className="unfold" data-leaving={closing === key || undefined}>
                      <div>
                        <div className="flex flex-col gap-4 px-4 pb-4">
                          <PayTo name={t.to} details={pay.details[t.to]} />
                          {mine && <MarkPaid token={pay.token!} to={t.to} amount={t.amount} onDone={() => setOpen("")} />}
                        </div>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-muted">{who ? `${who} is even` : "Everyone's even 🎉"}</p>
        )}
        <p className="text-xs text-muted">Transfers are whole pesos. Anything under ₱1 counts as settled.</p>
      </div>

      {paidShown.length > 0 && (
        <div className="flex flex-col gap-2">
          <h3 className="font-medium">Paid</h3>
          <ul className="flex flex-col gap-3">
            {paidShown.map((p, i) => (
              <li key={p.row?.id ?? i} className="rise flex flex-col gap-2">
                <div className="flex justify-between gap-2 tabular-nums">
                  <span>
                    {p.from} → {p.to}
                  </span>
                  <span>{peso(p.amount)}</span>
                </div>
                {p.row && (
                  <p className="text-sm">
                    {p.row.confirmed ? <span className="text-accent">Confirmed ✓</span> : <span className="text-muted">Waiting for {p.to}</span>}
                    {p.row.receipt && (
                      <>
                        {" · "}
                        <a href={p.row.receipt} target="_blank" rel="noreferrer" className="text-accent underline">
                          Receipt
                        </a>
                      </>
                    )}
                  </p>
                )}
                {p.row && !p.row.confirmed && p.to === me && pay?.token && (
                  <ConfirmPayment token={pay.token} id={p.row.id} payer={p.from} amount={p.amount} />
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {actions}
      </div>

      <div className={CARD}>
      <h3 className="font-medium">Breakdown{errors.length > 0 && <span className="text-warn"> (incomplete)</span>}</h3>
      {who && (
        <div className="flex flex-col gap-2">
          <p className="text-sm text-muted">
            {who} was in {mine.length} of {spent.length} expenses
          </p>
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
        {who && <p className="text-sm text-muted">Per person</p>}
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
      </div>
      {children}
    </section>
  );
}
