import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Google sends people back here with a one-time code; trade it for a session, then go on.
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "";
  // Only same-site paths, so the link can't bounce people to another site.
  const to = next.startsWith("/") && !next.startsWith("//") ? next : "/trips";
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${origin}${to}`);
  }
  return NextResponse.redirect(`${origin}/?error=login`);
}
