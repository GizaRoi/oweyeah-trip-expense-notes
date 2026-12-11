"use client";
// The trip's ? button: how it works, then the notes guide with this trip's names, and Add to put an example at the end of the notes.
import { useState } from "react";
import { Guide } from "@/app/guide/guide";
import { Sheet } from "@/app/motion";
import { SAMPLE_NAMES } from "@/lib/guide";

export function GuideButton({ names, onAdd }: { names: string[]; onAdd?: (line: string) => void }) {
  const [open, setOpen] = useState(false);
  // shortcut: with fewer than 3 people the examples keep the sample names (they need 3 different ones), and can't be added.
  const own = names.length >= 3;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label="How OweYeah works" className="pill grid size-11 shrink-0 place-items-center font-medium">
        ?
      </button>
      {open && (
        <Sheet label="Guide" onClose={() => setOpen(false)}>
          {(close) => (
            <>
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold">Guide</h2>
                <button type="button" onClick={close} className="pill h-11 px-4 text-sm">
                  Close
                </button>
              </div>
              <Guide names={own ? names : SAMPLE_NAMES} onAdd={own && onAdd ? (line) => (onAdd(line), close()) : undefined} />
            </>
          )}
        </Sheet>
      )}
    </>
  );
}
