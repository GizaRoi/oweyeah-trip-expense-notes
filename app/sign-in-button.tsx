"use client";
import { createClient } from "@/lib/supabase/client";

/** next: where to land after login (a same-site path), e.g. back on an invite link. */
export function SignInButton({ next }: { next?: string }) {
  return (
    <button
      type="button"
      onClick={() =>
        createClient().auth.signInWithOAuth({
          provider: "google",
          options: { redirectTo: `${location.origin}/auth/callback${next ? `?next=${encodeURIComponent(next)}` : ""}` },
        })
      }
      className="mx-auto block h-12 w-full max-w-md rounded-full bg-foreground font-medium text-background"
    >
      Continue with Google
    </button>
  );
}
