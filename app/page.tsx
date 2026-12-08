// Static look preview with sample data (see the ui skill). The real home is the
// trip list (docs/flows.md Flow 5); the notepad below becomes /trips/[id].
const entries: { text: string; read?: string; warn?: boolean }[] = [
  { text: "Day 1" },
  { text: "roi paid grab 500", read: "₱500 · 5 × ₱100" },
  { text: "gwen jan paid “bnb deposit” 4000", read: "₱4,000 · 5 × ₱800" },
  { text: "lee paid “dinner with gwen” 800 only lee gwen", read: "₱800 · Lee ₱400 · Gwen ₱400" },
  { text: "shawn 300 sunscreen", read: "? Missing “paid”?", warn: true },
  { text: "lee paid jan 1000", read: "Lee → Jan ₱1,000" },
];

export default function Home() {
  return (
    <>
      <header className="sticky top-0 z-10 flex items-center justify-between px-3 py-2">
        <button type="button" aria-label="Trips" className="pill grid size-11 place-items-center font-semibold text-accent">
          O
        </button>
        <span className="pill px-4 py-2 text-sm font-medium">BnB Staycation</span>
        <button type="button" aria-label="Settings" className="pill grid size-11 place-items-center">
          <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
          </svg>
        </button>
      </header>

      <main className="flex flex-1 flex-col gap-6 px-5 pt-4 pb-32">
        {entries.map((e) => (
          <div key={e.text}>
            <p className={e.read ? "" : "font-medium text-muted"}>{e.text}</p>
            {e.read && (
              <p className={`mt-1 text-sm tabular-nums ${e.warn ? "text-warn" : "text-muted"}`}>{e.read}</p>
            )}
          </div>
        ))}
      </main>

      <div className="fixed inset-x-0 bottom-0 flex justify-center px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <button type="button" className="pill flex h-12 items-center gap-2 px-5 font-medium tabular-nums">
          <span>You owe</span>
          <span className="text-accent">₱1,989</span>
          <span className="text-muted">·</span>
          <span>Settle up ↓</span>
        </button>
      </div>
    </>
  );
}
