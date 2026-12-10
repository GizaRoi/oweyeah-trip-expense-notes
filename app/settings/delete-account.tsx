"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { deleteAccount } from "./actions";

export function DeleteAccount() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [adminOf, setAdminOf] = useState<string[]>([]);

  async function remove() {
    if (!confirm("Delete your account? You leave every trip. Your names stay in them, so what you owe or are owed still counts.")) return;
    setBusy(true);
    const res = await deleteAccount();
    setBusy(false);
    if (res.adminOf) return setAdminOf(res.adminOf);
    if (res.error) return setError(res.error);
    router.replace("/");
    router.refresh();
  }

  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-sm text-muted">Delete account</h2>
      <p className="text-sm text-muted">You leave every trip. Your names stay in them, so what you owe or are owed still counts.</p>
      {adminOf.length > 0 && (
        <p className="text-sm text-warn">
          You&apos;re the admin of {adminOf.join(", ")}. Delete {adminOf.length === 1 ? "that trip" : "those trips"} first (People → Trip).
        </p>
      )}
      {error && <p className="text-sm text-warn">{error}</p>}
      <button type="button" disabled={busy} onClick={remove} className="h-11 self-start rounded-full border border-red-600 px-4 text-sm text-red-600 disabled:opacity-50">
        Delete my account
      </button>
    </section>
  );
}
