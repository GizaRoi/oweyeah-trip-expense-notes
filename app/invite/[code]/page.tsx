import { Suspense } from "react";
import { SignInButton } from "@/app/sign-in-button";
import { createClient } from "@/lib/supabase/server";
import { Join } from "./join";

// A collaborator invite: log in with Google (coming back here), then join the trip and pick who you are.
export default function Invite(props: PageProps<"/invite/[code]">) {
  return (
    <div className="frame flex flex-1 flex-col gap-6 px-4 pt-10 pb-[max(1rem,env(safe-area-inset-bottom))]">
      <Suspense fallback={<p className="text-muted">Loading…</p>}>
        <InviteView params={props.params} />
      </Suspense>
    </div>
  );
}

async function InviteView({ params }: { params: PageProps<"/invite/[code]">["params"] }) {
  const { code } = await params;
  const { data } = await (await createClient()).auth.getClaims();
  if (data?.claims) return <Join code={code} me={data.claims.sub} />;
  return (
    <>
      <h1 className="text-xl font-semibold">You&apos;re invited to edit a trip&apos;s notes</h1>
      <p className="text-muted">Log in so the others know the edits are yours.</p>
      <div className="mt-auto">
        <SignInButton next={`/invite/${code}`} />
      </div>
    </>
  );
}
