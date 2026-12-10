"use client";
// The fix sheet for a `?` line: a small form that writes the line again in a form the app reads. Ctrl+Z brings the old one back.
import { useState } from "react";
import { chip } from "@/lib/chip";
import { commentsOf, fixLine, type Fix } from "@/lib/members";
import { RESERVED, type Entry, type Member } from "@/lib/parse";

/** A first guess from the broken line: names before "paid" are the payers, the first number is the amount. */
function guess(text: string, members: Member[]): Fix {
  const name = (w: string) => members.find((m) => [m.name, ...(m.aliases ?? [])].some((n) => n.toLowerCase() === w))?.name;
  const words = text.replace(/\([^)]*\)?/g, " ").toLowerCase().split(/[\s,;]+/).filter(Boolean);
  const payers: string[] = [];
  let i = 0;
  for (; i < words.length && (name(words[i]) || words[i] === "and" || words[i] === "&"); i++) if (name(words[i])) payers.push(name(words[i])!);
  const amount = words.find((w) => /^(₱|php|p)?\d[\d,]*(\.\d+)?k?$/.test(w))?.replace(/^(₱|php|p)/, "") ?? "";
  const label = words.slice(i).find((w) => !name(w) && !RESERVED.has(w) && !/\d/.test(w) && w !== "pd" && w.length > 1) ?? "";
  return { payers, label, amount, only: [], adjust: [] };
}

export function FixSheet({ entry, members, onSave, onClose }: { entry: Entry; members: Member[]; onSave: (line: string) => string | void; onClose: () => void }) {
  const [f, setF] = useState(() => guess(entry.text, members));
  const [error, setError] = useState("");
  const names = members.map((m) => m.name);
  const keep = commentsOf(entry.text);
  const out = fixLine(f, members, keep);
  const toggle = (list: string[], n: string) => (list.includes(n) ? list.filter((x) => x !== n) : [...list, n]);
  const ok = out.entry.type === "expense" && f.payers.length > 0;

  return (
    <div role="dialog" aria-label="Fix this line" className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 md:items-center" onClick={onClose}>
      <div
        className="flex max-h-[90dvh] w-full max-w-md flex-col gap-4 overflow-y-auto rounded-t-3xl bg-background p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] md:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div>
          <h2 className="text-lg font-semibold">Fix this line</h2>
          <p className="font-mono text-sm break-words text-muted">{entry.text}</p>
        </div>

        <fieldset className="flex min-w-0 flex-col gap-2">
          <legend className="mb-1 text-sm text-muted">Who paid</legend>
          <Chips names={names} on={f.payers} onTap={(n) => setF({ ...f, payers: toggle(f.payers, n) })} />
        </fieldset>

        <div className="flex gap-2">
          <label className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="text-sm text-muted">For</span>
            <input value={f.label} onChange={(e) => setF({ ...f, label: e.target.value })} placeholder="dinner" autoCapitalize="none" className="pill h-11 px-4" />
          </label>
          <label className="flex w-32 flex-col gap-1">
            <span className="text-sm text-muted">Amount</span>
            <input value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} inputMode="decimal" placeholder="500" className="pill h-11 px-4 tabular-nums" />
          </label>
        </div>

        <fieldset className="flex min-w-0 flex-col gap-2">
          <legend className="mb-1 text-sm text-muted">Split with</legend>
          <div className="flex gap-2">
            <button type="button" aria-pressed={!f.only.length} onClick={() => setF({ ...f, only: [] })} className={tab(!f.only.length)}>
              Everyone
            </button>
            <button type="button" aria-pressed={!!f.only.length} onClick={() => setF({ ...f, only: f.only.length ? f.only : [...f.payers] })} className={tab(!!f.only.length)}>
              Only some
            </button>
          </div>
          {f.only.length > 0 && <Chips names={names} on={f.only} onTap={(n) => setF({ ...f, only: toggle(f.only, n) })} />}
        </fieldset>

        <fieldset className="flex min-w-0 flex-col gap-2">
          <legend className="mb-1 text-sm text-muted">Someone pays more or less? (x2, 50%, half, 200)</legend>
          {f.adjust.map((a, i) => (
            <div key={i} className="flex gap-2">
              <select
                value={a.name}
                onChange={(e) => setF({ ...f, adjust: f.adjust.map((x, k) => (k === i ? { ...x, name: e.target.value } : x)) })}
                aria-label="Who"
                className="pill h-11 px-3"
              >
                {names.map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
              <input
                value={a.value}
                onChange={(e) => setF({ ...f, adjust: f.adjust.map((x, k) => (k === i ? { ...x, value: e.target.value } : x)) })}
                aria-label={`How much for ${a.name}`}
                placeholder="x2"
                autoCapitalize="none"
                className="pill h-11 min-w-0 flex-1 px-4"
              />
              <button type="button" onClick={() => setF({ ...f, adjust: f.adjust.filter((_, k) => k !== i) })} aria-label="Remove" className="pill h-11 px-3">
                ✕
              </button>
            </div>
          ))}
          <button type="button" onClick={() => setF({ ...f, adjust: [...f.adjust, { name: names[0], value: "" }] })} className="pill h-11 self-start px-4 text-sm">
            + Adjust someone
          </button>
        </fieldset>

        <div className="rounded-2xl bg-surface p-3 text-sm shadow-sm">
          <p className="font-mono break-words">{out.line || " "}</p>
          <p className={ok ? "text-muted" : "text-warn"}>{f.payers.length ? chip(out.entry, names.length) : "Pick who paid"}</p>
        </div>
        {error && <p className="text-sm text-warn">{error}</p>}

        <div className="flex gap-2">
          <button
            type="button"
            disabled={!ok}
            onClick={() => {
              const e = onSave(out.line);
              if (e) setError(e);
            }}
            className="h-12 flex-1 rounded-full bg-accent font-medium text-on-accent disabled:opacity-40"
          >
            Replace the line
          </button>
          <button type="button" onClick={onClose} className="pill h-12 px-5">
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

const tab = (on: boolean) => `h-11 rounded-full px-4 text-sm ${on ? "bg-foreground text-background" : "pill"}`;

function Chips({ names, on, onTap }: { names: string[]; on: string[]; onTap: (n: string) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {names.map((n) => (
        <button key={n} type="button" aria-pressed={on.includes(n)} onClick={() => onTap(n)} className={`min-h-11 rounded-full px-4 text-sm ${on.includes(n) ? "bg-accent text-on-accent" : "pill"}`}>
          {n}
        </button>
      ))}
    </div>
  );
}
