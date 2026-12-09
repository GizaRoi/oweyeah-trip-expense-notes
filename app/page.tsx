import { Suspense } from "react";
import { SignInButton } from "./sign-in-button";

async function LoginError({ searchParams }: { searchParams: PageProps<"/">["searchParams"] }) {
  const { error } = await searchParams;
  return error ? <p className="text-warn">Login didn&apos;t finish. Try again.</p> : null;
}

// Landing: what it does, a sample of the result, and Google login. proxy.ts sends logged-in people to /trips.
export default function Home(props: PageProps<"/">) {
  return (
    // Phone: pitch, sample, then the button pinned at the bottom. Desktop: pitch and button left, sample right.
    <main className="frame flex flex-1 flex-col gap-8 px-5 pt-12 md:landscape:grid md:landscape:grid-cols-2 md:landscape:content-center md:landscape:gap-x-12 md:landscape:gap-y-6 md:landscape:pb-12">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">OweNote</h1>
        <p className="text-lg text-muted">Log trip expenses like a note. Get the fewest transfers to settle up.</p>
      </div>

      <div className="flex flex-col gap-4 rounded-3xl bg-white p-5 shadow-sm md:landscape:col-start-2 md:landscape:row-span-3 md:landscape:row-start-1 md:landscape:self-center">
        <div>
          <p>roi paid grab 600</p>
          <p className="text-sm text-muted tabular-nums">₱600 · 3 × ₱200</p>
        </div>
        <div>
          <p>
            gwen paid dinner 1500 only gwen jan <span className="text-muted">(bday ni jan)</span>
          </p>
          <p className="text-sm text-muted tabular-nums">₱1,500 · gwen ₱750 · jan ₱750</p>
        </div>
        <div className="flex flex-col gap-1 border-t border-black/5 pt-4 tabular-nums">
          <p className="text-sm text-muted">Settle up</p>
          <p>
            jan → gwen <span className="text-accent">₱550</span>
          </p>
          <p>
            jan → roi <span className="text-accent">₱400</span>
          </p>
        </div>
      </div>

      <Suspense>
        <LoginError searchParams={props.searchParams} />
      </Suspense>
      <div className="sticky bottom-0 -mx-5 mt-auto p-4 md:landscape:static md:landscape:m-0 md:landscape:p-0">
        <SignInButton />
      </div>
    </main>
  );
}
