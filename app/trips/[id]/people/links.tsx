"use client";
// Admin: send each member their personal link, one tap per person. "Sent" is remembered on this phone;
// "Opened" comes from the server. No "copy all": pasting every link in the GC would let anyone act as anyone.
import { useRouter } from "next/navigation";
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { useLeave } from "@/app/motion";
import { errorText } from "@/lib/errors";
import { createClient } from "@/lib/supabase/client";

type Link = { member_id: string; name: string; token: string; opened_at: string | null };

const sentKey = (l: Link) => `oweyeah-sent-${l.member_id}`;
const url = (l: Link) => `${location.origin}/m/${l.token}`;

/** loggedIn: member ids linked to an account (you, collaborators). They use the app itself, so no link to send. */
export function Links({ title, links, loggedIn }: { title: string; links: Link[]; loggedIn: string[] }) {
  const router = useRouter();
  const [sent, setSent] = useState<Record<string, boolean>>({});
  const [qr, setQr] = useState<number | null>(null);
  const [error, setError] = useState("");

  // Remembered per token, so a reset link counts as not sent again.
  // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage only exists in the browser
  useEffect(() => setSent(Object.fromEntries(links.map((l) => [l.member_id, localStorage.getItem(sentKey(l)) === l.token]))), [links]);

  async function send(l: Link) {
    const text = `Hi ${l.name}! Your OweYeah link for ${title}: see what you owe, mark payments, add your GCash. It's just for you, don't forward:`;
    try {
      if (navigator.share) await navigator.share({ text, url: url(l) });
      else await navigator.clipboard.writeText(`${text} ${url(l)}`);
    } catch {
      return; // share sheet closed: not sent
    }
    localStorage.setItem(sentKey(l), l.token);
    setSent((s) => ({ ...s, [l.member_id]: true }));
  }

  async function reset(l: Link) {
    if (!confirm(`Reset ${l.name}'s link? The old one stops working, and you'll need to send the new one.`)) return;
    const res = await createClient().rpc("reset_member_link", { p_member: l.member_id });
    if (res.error) return setError(errorText(res));
    router.refresh();
  }

  const next = links.find((l) => !l.opened_at && !sent[l.member_id] && !loggedIn.includes(l.member_id));
  return (
    <section id="links" className="flex flex-col gap-2">
      <h2 className="text-sm text-muted">Personal links (no login needed)</h2>
      <ul className="flex flex-col">
        {links.map((l, i) => (
          <li key={l.member_id} className="flex min-h-12 items-center gap-2">
            <span className="min-w-0 flex-1 truncate">
              {l.name}
              <span className={l.opened_at ? "text-accent" : "text-muted"}>
                {" · "}
                {l.opened_at ? "Opened ✓" : loggedIn.includes(l.member_id) ? "Uses the app" : sent[l.member_id] ? "Sent" : "Not sent"}
              </span>
            </span>
            <button
              type="button"
              onClick={() => send(l)}
              className={`h-11 rounded-full px-4 text-sm ${next === l ? "bg-accent font-medium text-on-accent" : "pill"}`}
            >
              {next === l ? "Send next" : "Send"}
            </button>
            <button type="button" onClick={() => setQr(i)} aria-label={`Show ${l.name}'s link as a QR code`} className="pill h-11 px-3 text-sm">
              QR
            </button>
            <button type="button" onClick={() => reset(l)} aria-label={`Reset ${l.name}'s link`} className="pill h-11 px-3 text-sm text-muted">
              Reset
            </button>
          </li>
        ))}
      </ul>
      {error && <p className="text-sm text-warn">{error}</p>}
      {qr !== null && <ShowQr links={links} at={qr} onMove={setQr} onClose={() => setQr(null)} />}
    </section>
  );
}

/** Full screen, to scan in person. Next / previous to go through everyone. */
function ShowQr({ links, at, onMove, onClose }: { links: Link[]; at: number; onMove: (i: number) => void; onClose: () => void }) {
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
