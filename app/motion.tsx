"use client";
// Small motion helpers; the animations themselves are in globals.css (all off with "reduce motion").
import { useEffect, useState, type ReactNode } from "react";

export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Close with an exit animation: marks the element as leaving (data-leaving), then closes once it has played. */
export function useLeave(close: () => void, ms = 200) {
  const [leaving, setLeaving] = useState(false);
  const leave = () => {
    if (calm()) return close();
    setLeaving(true);
    setTimeout(close, ms);
  };
  return [leaving, leave] as const;
}

/** Bottom sheet (centered card on desktop) that slides in and out. Tapping outside closes it. */
export function Sheet({ label, onClose, children }: { label: string; onClose: () => void; children: (close: () => void) => ReactNode }) {
  const [leaving, close] = useLeave(onClose);
  // Escape closes it, like tapping outside (keyboards on desktop and tablets).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [close]);
  return (
    <div
      role="dialog"
      aria-label={label}
      data-leaving={leaving || undefined}
      className="sheet fixed inset-0 z-50 flex items-end justify-center bg-black/30 md:items-center"
      onClick={close}
    >
      <div
        className="sheet-panel flex max-h-[90dvh] w-full max-w-md flex-col gap-4 overflow-y-auto rounded-t-3xl bg-background p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] md:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        {children(close)}
      </div>
    </div>
  );
}

/** Glows for a moment each time `value` changes (not when it first shows). */
export function Glow({ value, children }: { value: unknown; children: ReactNode }) {
  const [prev, setPrev] = useState(value);
  const [changes, setChanges] = useState(0);
  if (value !== prev) {
    setPrev(value);
    setChanges(changes + 1);
  }
  // A new key restarts the animation on every change.
  return (
    <span key={changes} className={changes ? "glow" : undefined}>
      {children}
    </span>
  );
}
