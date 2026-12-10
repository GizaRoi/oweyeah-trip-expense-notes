"use client";
// The landing page's sample notes: the last line types itself in and Settle up changes with it, worked out by the
// app's own parser and settle math. Reduced motion: the finished notes, no typing.
import { useEffect, useState } from "react";
import { parseNotes } from "@/lib/parse";
import { peso, summarize } from "@/lib/settle";

const MEMBERS = ["roi", "gwen", "ghee", "louise"];
const LINES: { text: string; comment?: string; chip: string }[] = [
  { text: "roi paid grab 500, only roi, gwen", chip: "₱500 · roi ₱250 · gwen ₱250" },
  { text: "ghee paid dinner 3000, split all, ghee half", comment: "(thx ghee!)", chip: "₱3,000 · ghee ₱1,500 · 3 × ₱500" },
  { text: "gwen paid movies 1600, split all", chip: "₱1,600 · 4 × ₱400" },
];
const TYPED = { text: "louise paid dessert 400, split all", chip: "₱400 · 4 × ₱100" };

function transfers(lines: string[]) {
  const entries = parseNotes(lines.join("\n"), MEMBERS.map((name) => ({ name, aliases: [] })));
  const expenses = entries.flatMap((e) => (e.type === "expense" ? [e.expense] : []));
  return summarize(expenses, MEMBERS).transfers;
}
const BEFORE = transfers(LINES.map((l) => l.text));
const AFTER = transfers([...LINES.map((l) => l.text), TYPED.text]);

export function LandingDemo() {
  const [n, setN] = useState(TYPED.text.length);

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let i = 0;
    let timer: ReturnType<typeof setTimeout>;
    const step = () => {
      setN(i);
      // Type a letter every 60 ms; hold the finished line for 3 s, then start over.
      timer = i < TYPED.text.length ? setTimeout(step, 60) : setTimeout(() => ((i = 0), step()), 3000);
      i++;
    };
    timer = setTimeout(step, 800);
    return () => clearTimeout(timer);
  }, []);

  const done = n >= TYPED.text.length;
  const list = done ? AFTER : BEFORE;
  return (
    <>
      {LINES.map((l) => (
        <div key={l.text}>
          <p>
            {l.text}
            {l.comment && <span className="text-muted"> {l.comment}</span>}
          </p>
          <p className="text-sm text-muted tabular-nums">{l.chip}</p>
        </div>
      ))}
      <div aria-hidden>
        <p className="min-h-6">
          {TYPED.text.slice(0, n)}
          {!done && <span className="ml-px inline-block h-5 w-px translate-y-1 animate-pulse bg-foreground" />}
        </p>
        <p className="min-h-5 text-sm text-muted tabular-nums">{done ? TYPED.chip : ""}</p>
      </div>
      <p className="sr-only">
        {TYPED.text}. {TYPED.chip}
      </p>
      <div className="flex flex-col gap-1 border-t border-black/5 pt-4 tabular-nums">
        <p className="text-sm text-muted">Settle up</p>
        {list.map((t) => (
          <p key={`${t.from}-${t.to}`}>
            {t.from} → {t.to} <span className="text-accent">{peso(t.amount)}</span>
          </p>
        ))}
      </div>
    </>
  );
}
