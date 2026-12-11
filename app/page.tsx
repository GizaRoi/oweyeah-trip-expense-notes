import { Baloo_2 } from "next/font/google";
import Link from "next/link";
import { Suspense } from "react";
import { LandingDemo } from "./landing-demo";
import { SignInButton } from "./sign-in-button";
import { SupportButton } from "./support";

// The name gets its own font so it reads as a logo; everything else stays Geist.
const brand = Baloo_2({ weight: "700", subsets: ["latin"] });

const STEPS = ["Type expenses like a note", "Send each friend their own link", "Everyone sees who to pay, and how much"];

async function LoginError({ searchParams }: { searchParams: PageProps<"/">["searchParams"] }) {
  const { error } = await searchParams;
  return error ? <p className="text-warn md:landscape:row-start-4">Login didn&apos;t finish. Try again.</p> : null;
}

// Landing: what it does, live sample notes, how it works in 3 steps, and Google login. proxy.ts sends logged-in people to /trips.
export default function Home(props: PageProps<"/">) {
  return (
    // Phone: pitch, sample, then the button pinned at the bottom. Desktop: pitch and button left, sample right;
    // the 1fr rows above and below keep the left column centered on the sample however tall it gets.
    <main className="frame flex flex-1 flex-col gap-8 px-5 pt-12 md:landscape:grid md:landscape:grid-cols-2 md:landscape:grid-rows-[1fr_auto_auto_auto_auto_1fr] md:landscape:content-center md:landscape:gap-x-12 md:landscape:gap-y-6 md:landscape:pb-12">
      <div className="flex flex-col gap-2 md:landscape:row-start-2">
        <h1 className={`${brand.className} text-4xl leading-tight`}>OweYeah</h1>
        <p className="text-lg text-muted">Log trip expenses like a note. Get the fewest transfers to settle up.</p>
        <Link href="/guide" className="self-start text-accent underline-offset-4 hover:underline">
          How to write it →
        </Link>
      </div>

      <div
        aria-label="Sample notes"
        className="flex flex-col gap-4 rounded-3xl bg-surface p-5 shadow-sm md:landscape:col-start-2 md:landscape:row-span-6 md:landscape:row-start-1 md:landscape:self-center"
      >
        <LandingDemo />
      </div>

      <ol className="flex flex-col gap-3 md:landscape:row-start-3">
        {STEPS.map((step, i) => (
          <li key={step} className="flex items-center gap-3">
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-accent/10 text-sm font-medium text-accent">{i + 1}</span>
            {step}
          </li>
        ))}
        <li className="text-muted">Friends don&apos;t need an account: their link is enough.</li>
      </ol>

      <Suspense>
        <LoginError searchParams={props.searchParams} />
      </Suspense>
      <div className="sticky bottom-0 -mx-5 mt-auto bg-background p-4 md:landscape:static md:landscape:row-start-5 md:landscape:m-0 md:landscape:p-0">
        <SignInButton />
        <div className="mt-2 flex justify-center gap-4 text-sm text-muted">
          <Link href="/privacy" className="py-2 underline-offset-4 hover:underline">
            Privacy
          </Link>
          <SupportButton className="py-2 underline-offset-4 hover:underline">Buy me a coffee :D</SupportButton>
        </div>
      </div>
    </main>
  );
}
