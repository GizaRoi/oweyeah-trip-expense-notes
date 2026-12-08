"use client";
import { createClient } from "@/lib/supabase/client";

export function SignInButton() {
  return (
    <button
      type="button"
      onClick={() =>
        createClient().auth.signInWithOAuth({
          provider: "google",
          options: { redirectTo: `${location.origin}/auth/callback` },
        })
      }
      className="h-12 w-full rounded-full bg-foreground font-medium text-background"
    >
      Continue with Google
    </button>
  );
}
