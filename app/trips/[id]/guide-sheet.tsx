"use client";
// The trip's ? button: the guide with this trip's names, and Add to put an example at the end of the notes.
import { useState } from "react";
import { Guide } from "@/app/guide/guide";
import { SAMPLE_NAMES } from "@/lib/guide";

export function GuideButton({ names, onAdd }: { names: string[]; onAdd?: (line: string) => void }) {
  const [open, setOpen] = useState(false);
  // shortcut: with fewer than 3 people the examples keep the sample names (they need 3 different ones), and can't be added.
  const own = names.length >= 3;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label="How to write it" className="pill grid size-11 shrink-0 place-items-center font-medium">
        ?
      </button>
      {open && (
        <div role="dialog" aria-label="How to write it" className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 md:items-center" onClick={() => setOpen(false)}>
          <div
            className="flex max-h-[90dvh] w-full max-w-md flex-col gap-4 overflow-y-auto rounded-t-3xl bg-background p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] md:rounded-3xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">How to write it</h2>
              <button type="button" onClick={() => setOpen(false)} className="pill h-11 px-4 text-sm">
                Close
              </button>
            </div>
            <Guide
              names={own ? names : SAMPLE_NAMES}
              onAdd={own && onAdd ? (line) => (onAdd(line), setOpen(false)) : undefined}
            />
          </div>
        </div>
      )}
    </>
  );
}
