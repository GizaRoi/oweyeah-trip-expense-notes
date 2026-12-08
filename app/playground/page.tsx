"use client";
// Dev playground for Phase 1: type notes, see how each entry is read and who pays whom. No data is saved.
// shortcut: reachable by anyone who knows the URL, remove before launch (Phase 9).
import { useRef, useState } from "react";
import { comments, parseNotes, type Entry } from "@/lib/parse";
import { peso, shares, summarize } from "@/lib/settle";

const SAMPLE_MEMBERS = "roi reever ian lee shawn david peter louise";
const SAMPLE = `(Clubhouse BGC 8man)

lee david paid 15000 CH table, split all, peter 2500

reever paid 500 grab, only ian roi reever david

shawn paid 4000 extra jaeger, roi 50% (lakas kasi uminom)

reever paid 1500 suka fee, only ian louise (ASDHASDHASHDHASHH)

louise paid 700 mcdo, split all, roi 200

roi paid louise 200

peter paid 1500 grab ng lahat`;

function chip(e: Entry, everyone: number): string | null {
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

/** A line with its comments in grey: (…) anywhere, or the whole line when it starts with #. */
function Line({ text }: { text: string }) {
  if (text.trimStart().startsWith("#")) return <span className="text-muted">{text}</span>;
  const parts: React.ReactNode[] = [];
  let at = 0;
  for (const [a, b] of comments(text)) {
    parts.push(text.slice(at, a), <span key={a} className="text-muted">{text.slice(a, b)}</span>);
    at = b;
  }
  parts.push(text.slice(at));
  return <>{parts}</>;
}

export default function Playground() {
  const [names, setNames] = useState(SAMPLE_MEMBERS);
  const [notes, setNotes] = useState(SAMPLE);
  const backdrop = useRef<HTMLPreElement>(null);
  const members = [...new Set(names.toLowerCase().split(/[\s,]+/).filter(Boolean))];
  const entries = parseNotes(notes, members.map((name) => ({ name })));
  const sum = summarize(entries.flatMap((e) => (e.type === "expense" ? [e.expense] : [])), members);
  const errors = entries.filter((e) => e.type === "error").length;

  return (
    // Phone: one column, the page scrolls. Desktop: input on the left, results on the right, each panel scrolls; 60% wide when the screen is wider than square.
    <main className="flex flex-col gap-6 px-5 pt-6 pb-16 md:grid md:h-dvh md:grid-cols-2 md:gap-8 md:overflow-hidden md:px-8 md:py-6 md:landscape:mx-auto md:landscape:w-[60%]">
      <div className="flex flex-col gap-6 md:min-h-0">
        <h1 className="text-2xl font-semibold">Parser playground</h1>

        <label className="flex flex-col gap-1">
          <span className="text-sm text-muted">Members</span>
          <input value={names} onChange={(e) => setNames(e.target.value)} className="pill px-4 py-3" />
        </label>

        <label className="flex flex-col gap-1 md:min-h-0 md:flex-1">
          <span className="text-sm text-muted">Notes</span>
          {/* shortcut: a plain textarea can't color text, so a copy with grey comments sits behind it; CodeMirror replaces this in Phase 3. */}
          <div className="relative rounded-2xl bg-white shadow-sm md:min-h-0 md:flex-1">
            <pre
              ref={backdrop}
              aria-hidden
              className="pointer-events-none absolute inset-0 overflow-hidden p-4 font-mono text-base break-words whitespace-pre-wrap"
            >
              {notes.split("\n").map((l, i) => (
                <span key={i}>
                  {i > 0 && "\n"}
                  <Line text={l} />
                </span>
              ))}
              {"\n "}
            </pre>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              onScroll={(e) => backdrop.current && (backdrop.current.scrollTop = e.currentTarget.scrollTop)}
              rows={12}
              spellCheck={false}
              autoCapitalize="none"
              className="relative block w-full resize-none md:h-full bg-transparent p-4 font-mono text-base break-words whitespace-pre-wrap text-transparent caret-foreground"
            />
          </div>
        </label>
      </div>

      <div className="flex flex-col gap-6 md:min-h-0">
        <section className="flex flex-col gap-4 md:min-h-0 md:flex-1 md:overflow-y-auto">
          <h2 className="font-semibold">How each line was read</h2>
          {entries.map((e) => (
            <div key={`${e.from}-${e.to}`}>
              <p className={`whitespace-pre-wrap ${e.type === "note" ? "text-muted" : ""}`}>
                <span className="mr-2 text-xs text-muted tabular-nums">{e.from + 1}</span>
                {e.text.split("\n").map((l, i) => (
                  <span key={i}>
                    {i > 0 && "\n"}
                    <Line text={l} />
                  </span>
                ))}
              </p>
              {chip(e, members.length) && (
                <p className={`mt-1 text-sm tabular-nums ${e.type === "error" ? "text-warn" : "text-muted"}`}>{chip(e, members.length)}</p>
              )}
            </div>
          ))}
        </section>

        <section className="flex flex-col gap-3 md:min-h-0 md:flex-1 md:overflow-y-auto">
          <h2 className="font-semibold">Summary · trip total {peso(sum.total)}</h2>
          {errors > 0 && <p className="text-sm text-warn">{errors} line(s) not counted</p>}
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
                <tr key={p.member}>
                  <td>{p.member}</td>
                  <td className="text-right">{peso(p.paid)}</td>
                  <td className="text-right">{peso(p.share)}</td>
                  <td className="text-right">{peso(p.net)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <h2 className="font-semibold">Transfers</h2>
          {sum.transfers.length ? (
            <ul className="flex flex-col gap-1">
              {sum.transfers.map((t) => (
                <li key={`${t.from}-${t.to}`} className="tabular-nums">
                  {t.from} → {t.to} <span className="text-accent">{peso(t.amount)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted">Everyone&apos;s even 🎉</p>
          )}
        </section>
      </div>
    </main>
  );
}
