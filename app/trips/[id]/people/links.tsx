"use client";
// Full-screen QR of a personal link, to scan in person.
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { useLeave } from "@/app/motion";

type Link = { member_id: string; name: string; token: string; opened_at: string | null };

const url = (l: Link) => `${location.origin}/m/${l.token}`;

/** Full screen, to scan in person. Next / previous to go through everyone. */
export function ShowQr({ links, at, onMove, onClose }: { links: Link[]; at: number; onMove: (i: number) => void; onClose: () => void }) {
  const l = links[at];
  const [leaving, close] = useLeave(onClose);
  const [src, setSrc] = useState("");
  useEffect(() => {
    QRCode.toDataURL(url(l), { width: 640, margin: 2 }).then(setSrc, () => setSrc(""));
  }, [l]);
  return (
    <div role="dialog" aria-label={`${l.name}'s link`} data-leaving={leaving || undefined} className="fade fixed inset-0 z-50 flex flex-col items-center justify-center gap-6 bg-background p-6">
      <p className="text-xl font-semibold">{l.name}</p>
      {/* eslint-disable-next-line @next/next/no-img-element -- generated data URL */}
      {src && <img src={src} alt={`QR code for ${l.name}'s personal link`} className="w-full max-w-xs rounded-2xl bg-white" />}
      <p className="text-center text-sm text-muted">Scan with the phone camera. It opens {l.name}&apos;s page, no login.</p>
      <div className="flex w-full max-w-md gap-2 pb-[env(safe-area-inset-bottom)]">
        <button type="button" disabled={at === 0} onClick={() => onMove(at - 1)} className="pill h-12 flex-1 disabled:opacity-40">
          ← Previous
        </button>
        <button type="button" onClick={close} className="pill h-12 px-5">
          Done
        </button>
        <button type="button" disabled={at === links.length - 1} onClick={() => onMove(at + 1)} className="pill h-12 flex-1 disabled:opacity-40">
          Next →
        </button>
      </div>
    </div>
  );
}
