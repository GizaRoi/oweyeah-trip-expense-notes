"use client";
// The landing page's sample notes: the last two lines type themselves in, one after the other, and Settle up changes
// after each, worked out by the app's own parser and settle math. It shows the app's motion too: changed amounts glow,
// new transfers rise in (globals.css). Reduced motion: the finished notes, no typing.
import { useEffect, useState } from "react";
import { Glow } from "./motion";
import { parseNotes } from "@/lib/parse";
import { peso, summarize } from "@/lib/settle";

const MEMBERS = ["roi", "gwen", "ghee", "louise"];
type Line = { text: string; comment?: string; chip: string };
const FIXED: Line[] = [
  { text: "roi paid grab 500, only roi, gwen", chip: "₱500 · roi ₱250 · gwen ₱250" },
  { text: "ghee paid dinner 3000, split all, ghee half", comment: "(thx ghee!)", chip: "₱3,000 · ghee ₱1,500 · 3 × ₱500" },
];
const TYPED: Line[] = [
  { text: "gwen paid movies 1600, split all", chip: "₱1,600 · 4 × ₱400" },
  { text: "louise paid dessert 400, split all", chip: "₱400 · 4 × ₱100" },
];

/** Settle up after the fixed lines plus the first `done` typed ones. */
const SETTLE = [0, 1, 2].map((done) => {
  const text = [...FIXED, ...TYPED.slice(0, done)].map((l) => l.text).join("\n");
  const entries = parseNotes(text, MEMBERS.map((name) => ({ name, aliases: [] })));
  return summarize(entries.flatMap((e) => (e.type === "expense" ? [e.expense] : [])), MEMBERS).transfers;
});

export function LandingDemo() {
  // Which typed line is being typed (TYPED.length = all done), and how many of its letters are showing.
  const [at, setAt] = useState({ line: TYPED.length, n: 0 });

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let line = 0;
    let n = 0;
    let timer: ReturnType<typeof setTimeout>;
    const step = () => {
      setAt({ line, n });
      if (n < TYPED[line].text.length) {
        n++;
        timer = setTimeout(step, 60); // a letter every 60 ms
      } else if (line < TYPED.length - 1) {
        timer = setTimeout(() => ((line++, (n = 0)), step()), 2000); // 2 s on the finished line, then the next
      } else {
        timer = setTimeout(() => ((line = 0), (n = 0), step()), 3000); // all done: hold 3 s, start over
      }
    };
    timer = setTimeout(step, 800);
    return () => clearTimeout(timer);
  }, []);

  const done = (i: number) => i < at.line || (i === at.line && at.n >= TYPED[i].text.length);
  const finished = TYPED.filter((_, i) => done(i)).length;
  return (
    <>
      {FIXED.map((l) => (
        <div key={l.text}>
          <p>
            {l.text}
            {l.comment && <span className="text-muted"> {l.comment}</span>}
          </p>
          <p className="text-sm text-muted tabular-nums">{l.chip}</p>
        </div>
      ))}
      {TYPED.map((l, i) => (
        <div key={l.text} aria-hidden>
          <p className="min-h-6">
            {i < at.line ? l.text : i === at.line ? l.text.slice(0, at.n) : ""}
            {i === at.line && !done(i) && <span className="ml-px inline-block h-5 w-px translate-y-1 animate-pulse bg-foreground" />}
          </p>
          <p className="min-h-5 text-sm text-muted tabular-nums">{done(i) ? l.chip : ""}</p>
        </div>
      ))}
      <p className="sr-only">{TYPED.map((l) => `${l.text}. ${l.chip}.`).join(" ")}</p>
      <div className="flex flex-col gap-1 border-t border-field pt-4 tabular-nums">
        <p className="text-sm text-muted">Settle up</p>
        {SETTLE[finished].map((t) => (
          <p key={`${t.from}-${t.to}`} className="rise">
            {t.from} → {t.to}{" "}
            <span className="text-accent">
              <Glow value={t.amount}>{peso(t.amount)}</Glow>
            </span>
          </p>
        ))}
      </div>
    </>
  );
}
