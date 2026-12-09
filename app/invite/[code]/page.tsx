import Link from "next/link";
import { Suspense } from "react";
import { SignInButton } from "@/app/sign-in-button";
import { createClient } from "@/lib/supabase/server";
import { Join } from "./join";

// A collaborator invite: log in with Google (coming back here), then join the trip and pick who you are.
export default function Invite(props: PageProps<"/invite/[code]">) {
  return (
    <div className="frame flex flex-1 flex-col justify-center gap-6 px-6 py-10 text-center">
      <Suspense fallback={<p className="text-muted">Loading…</p>}>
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
  if (data?.claims) return <Join code={code} me={data.claims.sub} />;

  const { data: info } = await supabase
    .rpc("invite_info", { p_code: code })
    .maybeSingle<{ trip_title: string; admin_name: string | null }>();
  const info2 = code === "demo" ? { trip_title: "Boracay Summer 2027", admin_name: "roi" } : info; // TEMP
  if (!info2)
    return (
      <>
        <h1 className="text-xl font-semibold">This invite link expired or was already used</h1>
        <p className="text-muted">Ask whoever sent it for a new one.</p>
        <Link href="/" className="pill mx-auto grid h-12 w-full max-w-sm place-items-center">
          Go to OweYeah
        </Link>
      </>
    );
  return (
    <>
      <div className="flex flex-col gap-2">
        <p className="text-muted">
          {info2.admin_name ? `${cap(info2.admin_name)} invited you to help track expenses for` : "You're invited to help track expenses for"}
        </p>
        <h1 className="text-2xl font-semibold break-words">{info2.trip_title}</h1>
      </div>
      <p className="text-muted">Log in so the others know the edits are yours.</p>
      <div className="mx-auto w-full max-w-sm">
        <SignInButton next={`/invite/${code}`} />
      </div>
    </>
  );
}
