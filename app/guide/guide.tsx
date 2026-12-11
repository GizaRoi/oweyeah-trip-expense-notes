// The guide's content. No hooks: /guide renders it on the server; the trip's ? sheet passes `onAdd` to put a line in.
import { QUESTION_MARK, REMINDERS, STEPS, TOPICS, withNames } from "@/lib/guide";

export function Guide({ names, onAdd }: { names: string[]; onAdd?: (line: string) => void }) {
  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-2">
        <h2 className="font-medium">How it works</h2>
        <ol className="flex list-decimal flex-col gap-2 pl-5 text-sm">
          {STEPS.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
      </section>
      <section className="flex flex-col gap-2 rounded-2xl border border-warn/40 p-4">
        <h2 className="font-medium">Before you start</h2>
        <ul className="flex list-disc flex-col gap-1 pl-5 text-sm">
          {REMINDERS.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      </section>
      <h2 className="-mb-3 text-lg font-semibold">How to write it</h2>
      {TOPICS.map((t) => (
        <section key={t.title} className="flex flex-col gap-2">
          <h2 className="font-medium">{t.title}</h2>
          {t.examples.map((ex) => {
            const line = withNames(ex.line, names);
            return (
              <div key={ex.line} className="flex items-start gap-2 rounded-2xl bg-surface p-3 shadow-sm">
                <div className="min-w-0 flex-1">
                  <p className="font-mono text-sm break-words">{line}</p>
                  <p className="text-sm text-muted">{ex.means}</p>
                </div>
                {onAdd && (
                  <button type="button" onClick={() => onAdd(line)} aria-label={`Add ${line}`} className="pill h-11 shrink-0 px-4 text-sm">
                    Add
                  </button>
                )}
              </div>
            );
          })}
          {t.tip && <p className="text-sm text-warn">{withNames(t.tip, names)}</p>}
        </section>
      ))}
      <section className="flex flex-col gap-1">
        <h2 className="font-medium">When a line shows ?</h2>
        <p className="text-sm text-muted">{QUESTION_MARK}</p>
      </section>
    </div>
  );
}
