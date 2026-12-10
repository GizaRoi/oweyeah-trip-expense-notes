import type { Metadata } from "next";
import Link from "next/link";
import { SAMPLE_NAMES } from "@/lib/guide";
import { Guide } from "./guide";
import { BackIcon } from "@/app/back-icon";

export const metadata: Metadata = { title: "How to write it · OweYeah" };

// Open to everyone, logged in or not: learn the notes before or during a trip.
export default function GuidePage() {
  return (
    <div className="frame flex flex-1 flex-col">
      <header className="flex items-center gap-2 px-4 pt-4">
        <Link href="/" aria-label="Back" className="pill grid size-11 shrink-0 place-items-center">
          <BackIcon />
        </Link>
        <h1 className="text-xl font-semibold">How to write it</h1>
      </header>
      <main className="flex max-w-prose flex-col px-4 pt-6 pb-16">
        <Guide names={SAMPLE_NAMES} />
      </main>
    </div>
  );
}
