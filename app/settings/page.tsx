import Link from "next/link";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { SignOutButton } from "../trips/sign-out-button";
import { DeleteAccount } from "./delete-account";
import { NotesFontPicker, NotesSizePicker, ThemePicker } from "./theme-picker";
import { LinesSkeleton } from "@/app/skeletons";
import { BackIcon } from "@/app/back-icon";
import { SupportButton } from "@/app/support";

// Your preferences and account.
export default function Settings() {
  return (
    <div className="frame flex flex-1 flex-col">
      <header className="flex items-center gap-2 px-4 pt-4">
        <Link href="/trips" aria-label="Back to trips" className="pill grid size-11 shrink-0 place-items-center">
          <BackIcon />
        </Link>
        <h1 className="text-xl font-semibold">Settings</h1>
      </header>
      <main className="flex flex-col gap-8 px-4 pt-6 pb-16">
        <ThemePicker />
        <NotesFontPicker />
        <NotesSizePicker />
        <Suspense fallback={<LinesSkeleton />}>
          <Account />
        </Suspense>
      </main>
    </div>
  );
}

async function Account() {
  const { data } = await (await createClient()).auth.getUser();
  return (
    <>
      <section className="appear flex flex-col gap-2">
        <h2 className="text-sm text-muted">Account</h2>
        <div className="flex min-h-12 items-center justify-between gap-2">
          <span className="min-w-0 truncate">{data.user?.email ?? "Logged in with Google"}</span>
          <SignOutButton />
        </div>
      </section>
      <DeleteAccount />
      <SupportButton className="pill h-11 self-start px-4 text-sm">Buy me a coffee :D</SupportButton>
      <Link href="/privacy" className="self-start text-sm text-muted underline">
        Privacy
      </Link>
    </>
  );
}
