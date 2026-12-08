import { Suspense } from "react";
import { SignInButton } from "./sign-in-button";

async function LoginError({ searchParams }: { searchParams: PageProps<"/">["searchParams"] }) {
  const { error } = await searchParams;
  return error ? <p className="text-warn">Login didn&apos;t finish. Try again.</p> : null;
}

// Landing: what it does, a sample of the result, and Google login. proxy.ts sends logged-in people to /trips.
export default function Home(props: PageProps<"/">) {
  return (
    <>
      <main className="flex flex-1 flex-col gap-8 px-5 pt-12 pb-8">
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl font-semibold tracking-tight">OweYeah</h1>
          <p className="text-lg text-muted">
            Log trip expenses like a note. Get the fewest transfers to settle up.
          </p>
        </div>

        <div className="flex flex-col gap-4 rounded-3xl bg-white p-5 shadow-sm">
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
      </main>
      <div className="sticky bottom-0 p-4">
        <SignInButton />
      </div>
    </>
  );
}
