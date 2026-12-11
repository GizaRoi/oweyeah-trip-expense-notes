"use client";
// Buy me a coffee: a sheet with the GCash and MariBank QR codes (public/support), so nobody leaves the page.
import { useState, type ReactNode } from "react";
import { Sheet } from "@/app/motion";

const QRS = [
  { label: "GCash", src: "/support/gcash.png" },
  { label: "MariBank", src: "/support/maribank.png" },
];

export function SupportButton({ className, children }: { className: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className}>
        {children}
      </button>
      {open && (
        <Sheet label="Buy me a coffee" onClose={() => setOpen(false)}>
          {(close) => (
            <>
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold">Buy me a coffee ☕</h2>
                <button type="button" onClick={close} className="pill h-11 px-4 text-sm">
                  Close
                </button>
              </div>
              <p className="text-muted">
                OweYeah is free, with no ads. If it saved your group some math, a coffee keeps it running. Scan with any bank or e-wallet
                app (InstaPay).
              </p>
              <div className="grid grid-cols-2 gap-3">
                {QRS.map((q) => (
                  <figure key={q.label} className="flex flex-col items-center gap-2">
                    {/* eslint-disable-next-line @next/next/no-img-element -- QR codes stay pixel-exact */}
                    <img src={q.src} alt={`${q.label} QR code`} className="w-full rounded-xl bg-white" />
                    <figcaption className="text-sm text-muted">{q.label}</figcaption>
                  </figure>
                ))}
              </div>
              <p className="text-sm text-muted">Totally optional. Thank you!</p>
            </>
          )}
        </Sheet>
      )}
    </>
  );
}
