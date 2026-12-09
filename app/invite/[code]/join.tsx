"use client";
// Uses up the invite on open (no button: chat apps' link previews don't log in, so they can't use it up).
// The invite already names the member, so accepting links you to them; no "Which one is you?" here.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { errorText } from "@/lib/errors";
import { createClient } from "@/lib/supabase/client";

export function Join({ code }: { code: string }) {
  const router = useRouter();
  const [error, setError] = useState("");

  useEffect(() => {
    // Safe to run twice (React dev mode): someone who already has access just gets the trip back.
    createClient()
      .rpc("accept_invite", { p_code: code })
      .then((res) => (res.error ? setError(errorText(res)) : router.replace(`/trips/${res.data}`)));
  }, [code, router]);

  if (!error) return <p className="text-muted">Joining…</p>;
  return (
    <>
      <h1 className="text-xl font-semibold">{error}</h1>
      <Link href="/trips" className="pill mx-auto grid h-12 w-full max-w-sm place-items-center">
        Go to my trips
      </Link>
    </>
  );
}
