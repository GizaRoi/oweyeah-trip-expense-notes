import type { Metadata } from "next";
import Link from "next/link";
import { BackIcon } from "@/app/back-icon";

export const metadata: Metadata = { title: "Privacy · OweYeah" };

// Plain-language privacy notice (Philippine Data Privacy Act: say what's kept, who sees it, how to delete it).
export default function Privacy() {
  return (
    <div className="frame flex flex-1 flex-col">
      <header className="flex items-center gap-2 px-4 pt-4">
        <Link href="/" aria-label="Back" className="pill grid size-11 shrink-0 place-items-center">
          <BackIcon />
        </Link>
        <h1 className="text-xl font-semibold">Privacy</h1>
      </header>
      <main className="flex max-w-prose flex-col gap-5 px-4 pt-6 pb-16 [&_h2]:font-medium [&_p]:text-muted">
        <section className="flex flex-col gap-1">
          <h2>What we keep</h2>
          <p>
            Your Google account&apos;s email and name, so you can log in. For each trip: its notes, the names in it, and what people add to
            get paid: GCash numbers, QR code images and payment receipts.
          </p>
        </section>
        <section className="flex flex-col gap-1">
          <h2>Who sees it</h2>
          <p>
            Everyone in a trip sees its notes and names. A personal link shows one person what they owe and how to pay, including the
            GCash number and QR codes of who they pay. If the admin turns on the public link, anyone with it sees the expenses and who
            pays whom, but not receipts, QR codes or GCash numbers. We don&apos;t sell anything or show ads.
          </p>
        </section>
        <section className="flex flex-col gap-1">
          <h2>Where it&apos;s kept</h2>
          <p>
            In Supabase (database and image storage) and Vercel (the website). Error logs keep what went wrong, never your notes, names or
            numbers, and are kept for a short time.
          </p>
        </section>
        <section className="flex flex-col gap-1">
          <h2>Visits and speed</h2>
          <p>
            Vercel Web Analytics and Speed Insights count visits and measure how fast pages load, to see what to fix. They use no
            cookies and don&apos;t identify you. They see which kind of page was opened, never a link&apos;s code, a trip, or what&apos;s in
            it.
          </p>
        </section>
        <section className="flex flex-col gap-1">
          <h2>Deleting it</h2>
          <p>
            The admin can delete a trip (Manage → Trip): its notes, names, payments, QR codes and receipts are deleted for good. You can
            leave a trip, or delete your account in Settings. Your name stays in the trips you were in, because others&apos; balances
            depend on it; ask the trip&apos;s admin to rename or remove it.
          </p>
        </section>
      </main>
    </div>
  );
}
