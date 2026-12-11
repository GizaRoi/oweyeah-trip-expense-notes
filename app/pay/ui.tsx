"use client";
// Settling-up pieces shared by the trip page and personal links: how to pay someone, Mark as paid,
// Confirm / Not received, and your own payment details. All writes go through ./actions with the link token.
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { parsePesos } from "@/lib/pay";
import { peso } from "@/lib/settle";
import { IMAGE_ACCEPT, MAX_SIDE, reencode } from "@/lib/reencode";
import { addQr, confirmPayment, markPaid, notReceived, removeQr, setGcash } from "./actions";
import type { PayDetails } from "./server";

type Act = () => Promise<{ error?: string }>;

/** Runs a server action, shows its error, refreshes the page's data when it worked. */
function useAction() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  const run = (act: Act, done?: () => void) =>
    start(async () => {
      const r = await act().catch(() => ({ error: "No connection. Try again." }));
      setError(r.error ?? "");
      if (!r.error) {
        done?.();
        router.refresh();
      }
    });
  return { error, busy, run };
}

// File pickers: the browser's grey "Choose File" box restyled as one of our pill buttons.
const FILE =
  "text-sm text-muted file:mr-3 file:h-11 file:cursor-pointer file:rounded-full file:border-0 file:bg-field file:px-4 file:text-base file:text-foreground";

const Err = ({ error }: { error: string }) => (error ? <p className="text-sm text-warn">{error}</p> : null);

/** The receiver's GCash number (copy) and QR codes. */
export function PayTo({ name, details }: { name: string; details: PayDetails[string] | undefined }) {
  const [copied, setCopied] = useState(false);
  if (!details?.gcash && !details?.qrs.length) return <p className="text-sm text-muted">{name} hasn&apos;t added GCash or a bank QR yet.</p>;
  return (
    <div className="flex flex-col gap-3">
      {details.gcash && (
        <button
          type="button"
          onClick={() => navigator.clipboard.writeText(details.gcash!).then(() => setCopied(true))}
          className="flex min-h-11 items-center justify-between gap-2 rounded-xl bg-field px-3 text-left tabular-nums"
        >
          <span>GCash {details.gcash.replace(/^(\d{4})(\d{3})(\d{4})$/, "$1 $2 $3")}</span>
          <span className="text-sm text-accent">{copied ? "Copied ✓" : "Copy"}</span>
        </button>
      )}
      {details.qrs.map((q) => (
        <figure key={q.path} className="flex flex-col gap-1">
          <figcaption className="text-sm text-muted">{q.label}</figcaption>
          {/* eslint-disable-next-line @next/next/no-img-element -- private image via our own signed link (app/img) */}
          <img src={q.url} alt={`${name}'s ${q.label} QR code`} className="w-full max-w-64 rounded-xl bg-white" />
        </figure>
      ))}
    </div>
  );
}

/** Picks a photo, redraws it (no location data), and puts it in the form under `field`. */
async function withImage(form: FormData, field: string, file: File | null | undefined, maxSide: number): Promise<string | null> {
  if (!file || !file.size) {
    form.delete(field);
    return null;
  }
  const img = await reencode(file, maxSide);
  if ("error" in img) return img.error;
  form.set(field, img);
  return null;
}

export function MarkPaid({ token, to, amount, onDone }: { token: string; to: string; amount: number; onDone: () => void }) {
  const { error, busy, run } = useAction();
  const [local, setLocal] = useState("");
  const [typed, setTyped] = useState(String(amount / 100));
  // Paying more is fine (cash without exact change): the extra comes back through Settle up. Say so before it's sent.
  const extra = (parsePesos(typed) ?? 0) - amount;
  async function submit(form: FormData) {
    const bad = await withImage(form, "receipt", form.get("receipt") as File | null, MAX_SIDE.receipt);
    if (bad) return setLocal(bad);
    setLocal("");
    form.set("to", to);
    run(() => markPaid(token, form), onDone);
  }
  return (
    <form action={submit} className="flex flex-col gap-3">
      <label className="flex flex-col gap-1">
        <span className="text-sm text-muted">Amount you sent {to}</span>
        <input
          name="amount"
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          inputMode="decimal"
          required
          className="rounded-xl bg-field px-3 py-2 tabular-nums"
        />
      </label>
      {extra > 0 && (
        <p className="text-sm text-warn">
          That&apos;s {peso(extra)} more than you owe {to}. Fine if you paid cash without exact change: you&apos;ll get {peso(extra)} back, and
          Settle up will show from whom.
        </p>
      )}
      <label className="flex flex-col gap-1">
        <span className="text-sm text-muted">Receipt screenshot (optional)</span>
        <input name="receipt" type="file" accept={IMAGE_ACCEPT} className={FILE} />
      </label>
      <Err error={local || error} />
      <button disabled={busy} className="h-11 rounded-full bg-accent font-medium text-on-accent disabled:opacity-50">
        {busy ? "Saving…" : "Mark as paid"}
      </button>
    </form>
  );
}

/** For the person who was paid: Confirm, or Not received (takes the line out of the notes). */
export function ConfirmPayment({ token, id, payer, amount }: { token: string; id: string; payer: string; amount: number }) {
  const { error, busy, run } = useAction();
  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => run(() => confirmPayment(token, id))}
          className="h-11 flex-1 rounded-full bg-accent font-medium text-on-accent disabled:opacity-50"
        >
          Confirm
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() =>
            confirm(`Didn't get ${peso(amount)} from ${payer}? This takes the payment out of the notes.`) &&
            run(() => notReceived(token, id))
          }
          className="pill h-11 px-4 disabled:opacity-50"
        >
          Not received
        </button>
      </div>
      <Err error={error} />
    </div>
  );
}

/** Your own GCash number and QR codes (GCash, Maya, banks: QR only), so people can pay you. */
export function MyDetails({ token, details }: { token: string; details: PayDetails[string] | undefined }) {
  const { error, busy, run } = useAction();
  const [local, setLocal] = useState("");
  const [adding, setAdding] = useState(false);
  const qrs = details?.qrs ?? [];

  async function add(form: FormData) {
    const bad = await withImage(form, "file", form.get("file") as File | null, MAX_SIDE.qr);
    if (bad || !form.get("file")) return setLocal(bad ?? "Pick an image");
    setLocal("");
    run(() => addQr(token, form), () => setAdding(false));
  }

  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-medium">How people pay you</h2>
      <form action={(f) => run(() => setGcash(token, String(f.get("gcash") ?? "")))} className="flex gap-2">
        <input
          name="gcash"
          defaultValue={details?.gcash ?? ""}
          placeholder="GCash number, 0917 123 4567"
          inputMode="tel"
          autoComplete="tel"
          aria-label="GCash number"
          className="min-w-0 flex-1 rounded-xl bg-surface px-3 py-2 shadow-sm tabular-nums"
        />
        <button disabled={busy} className="pill h-11 px-4 disabled:opacity-50">
          Save
        </button>
      </form>

      {qrs.map((q) => (
        <div key={q.path} className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element -- private image via our own signed link (app/img) */}
          <img src={q.url} alt={`${q.label} QR code`} className="size-16 rounded-lg bg-white object-contain" />
          <span className="flex-1">{q.label}</span>
          <button type="button" disabled={busy} onClick={() => run(() => removeQr(token, q.path))} className="pill h-11 px-4 text-sm">
            Remove
          </button>
        </div>
      ))}

      {adding ? (
        <form action={add} className="flex flex-col gap-2 rounded-2xl bg-surface p-4 shadow-sm">
          <input name="label" placeholder="GCash, Maya, BPI…" maxLength={20} required aria-label="QR name" className="rounded-xl bg-field px-3 py-2" />
          <input name="file" type="file" accept={IMAGE_ACCEPT} required aria-label="QR image" className={FILE} />
          <div className="flex gap-2">
            <button disabled={busy} className="h-11 flex-1 rounded-full bg-accent font-medium text-on-accent disabled:opacity-50">
              {busy ? "Uploading…" : "Add QR"}
            </button>
            <button type="button" onClick={() => setAdding(false)} className="pill h-11 px-4">
              Cancel
            </button>
          </div>
        </form>
      ) : (
        qrs.length < 4 && (
          <button type="button" onClick={() => setAdding(true)} className="pill h-11 self-start px-4">
            Add a QR code
          </button>
        )
      )}
      <Err error={local || error} />
      <p className="text-xs text-muted">Banks and Maya: add their QR code. Account numbers aren&apos;t needed.</p>
    </section>
  );
}
