"use client";
// Anything that crashes below the root layout lands here instead of a blank screen. Notes typed on a trip are kept on
// the phone and sync once it reloads.
import Link from "next/link";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="frame flex flex-1 flex-col items-center justify-center gap-3 px-4 text-center">
      <p className="text-lg font-medium">Something went wrong</p>
      <p className="text-muted">Your notes are kept on this phone. Reload to try again.</p>
      <div className="flex gap-2">
        <button type="button" onClick={() => (reset(), location.reload())} className="h-11 rounded-full bg-foreground px-5 font-medium text-background">
          Reload
        </button>
        <Link href="/trips" className="pill grid h-11 place-items-center px-5">
          Your trips
        </Link>
      </div>
    </main>
  );
}
