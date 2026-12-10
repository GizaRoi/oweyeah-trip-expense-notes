import { Suspense } from "react";
import { SignInButton } from "./sign-in-button";

async function LoginError({ searchParams }: { searchParams: PageProps<"/">["searchParams"] }) {
  const { error } = await searchParams;
  return error ? <p className="text-warn md:landscape:row-start-3">Login didn&apos;t finish. Try again.</p> : null;
}

// Landing: what it does, a sample of the result, and Google login. proxy.ts sends logged-in people to /trips.
export default function Home(props: PageProps<"/">) {
  return (
    // Phone: pitch, sample, then the button pinned at the bottom. Desktop: pitch and button left, sample right;
    // the 1fr rows above and below keep the left column centered on the sample however tall it gets.
    <main className="frame flex flex-1 flex-col gap-8 px-5 pt-12 md:landscape:grid md:landscape:grid-cols-2 md:landscape:grid-rows-[1fr_auto_auto_auto_1fr] md:landscape:content-center md:landscape:gap-x-12 md:landscape:gap-y-6 md:landscape:pb-12">
      <div className="flex flex-col gap-2 md:landscape:row-start-2">
        <h1 className="text-3xl font-semibold tracking-tight">OweYeah</h1>
        <p className="text-lg text-muted">Log trip expenses like a note. Get the fewest transfers to settle up.</p>
      </div>

      <div className="flex flex-col gap-4 rounded-3xl bg-white p-5 shadow-sm md:landscape:col-start-2 md:landscape:row-span-5 md:landscape:row-start-1 md:landscape:self-center">
        <div>
          <p>roi paid grab 500, only roi, gwen</p>
          <p className="text-sm text-muted tabular-nums">₱500 · roi ₱250 · gwen ₱250</p>
        </div>
        <div>
          <p>
            louise paid dinner 2500, split all, louise 50% <span className="text-muted">(thanks louise!)</span>
          </p>
          <p className="text-sm text-muted tabular-nums">₱2,500 · louise ₱1,250 · the other 3 ₱1,250</p>
        </div>
        <div>
          <p>ghee paid dessert 400, split all</p>
          <p className="text-sm text-muted tabular-nums">₱400 · 4 × ₱100</p>
        </div>
        <div className="flex flex-col gap-1 border-t border-black/5 pt-4 tabular-nums">
          <p className="text-sm text-muted">Settle up</p>
          <p>
            gwen → louise <span className="text-accent">₱767</span>
          </p>
          <p>
            roi → louise <span className="text-accent">₱267</span>
          </p>
          <p>
            ghee → louise <span className="text-accent">₱116</span>
          </p>
        </div>
      </div>

      <Suspense>
        <LoginError searchParams={props.searchParams} />
      </Suspense>
      <div className="sticky bottom-0 -mx-5 mt-auto p-4 md:landscape:static md:landscape:row-start-4 md:landscape:m-0 md:landscape:p-0">
        <SignInButton />
      </div>
    </main>
  );
}
