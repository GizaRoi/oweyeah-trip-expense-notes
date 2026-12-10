import Link from "next/link";
import { Suspense } from "react";
import { SignInButton } from "@/app/sign-in-button";
import { createClient } from "@/lib/supabase/server";
import { Join } from "./join";
import { LinesSkeleton } from "@/app/skeletons";

// A collaborator invite: log in with Google (coming back here), then join the trip and pick who you are.
export default function Invite(props: PageProps<"/invite/[code]">) {
  return (
    <div className="frame flex flex-1 flex-col justify-center gap-6 px-6 py-10 text-center">
      <Suspense fallback={<LinesSkeleton />}>
        <InviteView params={props.params} />
      </Suspense>
    </div>
  );
}

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

async function InviteView({ params }: { params: PageProps<"/invite/[code]">["params"] }) {
  const { code } = await params;
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (data?.claims) return <Join code={code} />;

  const { data: info } = await supabase
    .rpc("invite_info", { p_code: code })
    .maybeSingle<{ trip_title: string; admin_name: string | null; member_name: string | null }>();
  if (!info)
    return (
      <>
        <h1 className="text-xl font-semibold">This invite link expired or was already used</h1>
        <p className="text-muted">Ask whoever sent it for a new one.</p>
        <Link href="/" className="pill mx-auto grid h-12 w-full max-w-md place-items-center">
          Go to OweYeah
        </Link>
      </>
    );
  return (
    <>
      <div className="flex flex-col gap-2">
        {info.member_name && <p className="text-lg">Hi {cap(info.member_name)}!</p>}
        <p className="text-muted">
          {info.admin_name ? `${cap(info.admin_name)} invited you to help track expenses for` : "You're invited to help track expenses for"}
        </p>
        <h1 className="text-2xl font-semibold break-words">{info.trip_title}</h1>
      </div>
      <p className="text-muted">Log in so the others know the edits are yours.</p>
      <div className="mx-auto w-full max-w-md">
        <SignInButton next={`/invite/${code}`} />
      </div>
    </>
  );
}
