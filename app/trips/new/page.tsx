"use client";
// Flow 1, step 4: title, members as chips, "Which one is you?", then create.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { errorText } from "@/lib/errors";
import { checkMemberName } from "@/lib/parse";
import { createClient } from "@/lib/supabase/client";
import { BackIcon } from "@/app/back-icon";

const defaultTitle = () => `Trip, ${new Date().toLocaleDateString("en-PH", { month: "short", day: "numeric" })}`;

export default function NewTrip() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [names, setNames] = useState<string[]>([]);
  const [draft, setDraft] = useState("");
  const [me, setMe] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  /** Adds each name; stops at the first bad one and leaves it in the box to fix. Returns the new list. */
  function add(parts: string[]): string[] {
    let list = names;
    for (const [i, part] of parts.entries()) {
      if (!part.trim()) continue;
      const r = checkMemberName(part, list);
      if (r.error) {
        setError(r.error);
        setDraft(parts.slice(i).join(", "));
        setNames(list);
        return list;
      }
      list = [...list, r.name];
    }
    setError("");
    setDraft("");
    setNames(list);
    return list;
  }

  function remove(i: number) {
    setNames(names.filter((_, j) => j !== i));
    setMe(me === i ? null : me !== null && me > i ? me - 1 : me);
  }

  async function create() {
    const list = draft.trim() ? add([draft]) : names;
    if (draft.trim() && list === names) return; // the typed name had an error
    if (list.length < 2) return setError("Add at least 2 people");
    setSaving(true);
    const res = await createClient().rpc("create_trip", {
      p_title: title.trim() || defaultTitle(),
      p_members: list,
      p_me: me,
    });
    if (res.error) {
      setSaving(false);
      return setError(errorText(res, { "23505": "Two people have the same name" }));
    }
    const data = res.data;
    // Next keeps this page's state after leaving it (Cache Components), so clear the form for the next trip.
    setSaving(false);
    setTitle("");
    setNames([]);
    setDraft("");
    setMe(null);
    router.push(`/trips/${data}`);
  }

  return (
    // Desktop: name and members on the left, "Which one is you?" on the right.
    <div className="frame flex flex-1 flex-col">
      <header className="flex items-center gap-2 px-4 pt-4">
        <Link href="/trips" aria-label="Back to trips" className="pill grid size-11 place-items-center">
          <BackIcon />
        </Link>
        <h1 className="text-xl font-semibold">New trip</h1>
      </header>

      <main className="flex flex-1 flex-col gap-6 px-4 pt-6 pb-28 md:landscape:grid md:landscape:grid-cols-2 md:landscape:content-start md:landscape:gap-x-12">
        <div className="flex flex-col gap-6">
          <label className="flex flex-col gap-1">
            <span className="text-sm text-muted">Trip name</span>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="BnB Staycation 12/2026"
              maxLength={80}
              className="rounded-2xl bg-surface px-4 py-3 shadow-sm"
            />
          </label>

          <div className="flex flex-col gap-2">
            <label htmlFor="member" className="text-sm text-muted">
              Who&apos;s going? Type a name, then Enter or comma.
            </label>
            <div className="chip-field flex flex-wrap items-center gap-2 rounded-2xl bg-surface p-2 shadow-sm">
              {names.map((n, i) => (
                <span key={n} className="flex items-center gap-1 rounded-full bg-field py-1 pr-1 pl-3">
                  {n}
                  <button
                    type="button"
                    aria-label={`Remove ${n}`}
                    onClick={() => remove(i)}
                    className="grid size-8 place-items-center rounded-full text-muted"
                  >
                    ×
                  </button>
                </span>
              ))}
              <input
                id="member"
                value={draft}
                onChange={(e) => {
                  const v = e.target.value;
                  // add() trims each name and joins its words with _. While typing, a space between words shows as _ and a leading one is dropped.
                  if (/[,\n]/.test(v)) add(v.split(/[,\n]/));
                  else setDraft(v.replace(/^\s+/, "").replace(/(\S)\s+(?=\S)/g, "$1_"));
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    add([draft]);
                  } else if (e.key === "Backspace" && !draft && names.length) remove(names.length - 1);
                }}
                onPaste={(e) => {
                  e.preventDefault();
                  add(e.clipboardData.getData("text").split(/[,\n]/));
                }}
                placeholder={names.length ? "" : "roi, gwen, jan_paolo"}
                autoCapitalize="none"
                autoComplete="off"
                enterKeyHint="next"
                className="h-11 min-w-24 flex-1 bg-transparent px-2"
              />
            </div>
            {error && <p className="text-sm text-warn">{error}</p>}
          </div>
        </div>

        {names.length > 0 && (
          <div className="flex flex-col gap-2">
            <p className="text-sm text-muted">Which one is you? (optional)</p>
            <div className="flex flex-wrap gap-2">
              {names.map((n, i) => (
                <button
                  key={n}
                  type="button"
                  aria-pressed={me === i}
                  onClick={() => setMe(me === i ? null : i)}
                  className={`h-11 rounded-full px-4 ${me === i ? "bg-accent text-on-accent" : "pill"}`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
        )}
      </main>

      <div className="frame fixed inset-x-0 bottom-0 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <button
          type="button"
          onClick={create}
          disabled={saving}
          className="mx-auto block h-12 w-full max-w-md rounded-full bg-foreground font-medium text-background disabled:opacity-50"
        >
          {saving ? "Creating…" : "Create trip"}
        </button>
      </div>
    </div>
  );
}
