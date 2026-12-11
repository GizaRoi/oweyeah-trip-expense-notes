import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Refreshes the Supabase session on each page request and writes the new auth cookies back.
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
          Object.entries(headers).forEach(([key, value]) => response.headers.set(key, value));
        },
      },
    },
  );

  // Don't put code between creating the client and this call: it's what refreshes the session.
  const { data } = await supabase.auth.getClaims();

  // /trips and /settings need a login; logged-in people skip the landing page. Data is protected by RLS either way.
  const path = request.nextUrl.pathname;
  const loggedIn = Boolean(data?.claims);
  const to = !loggedIn && (path.startsWith("/trips") || path.startsWith("/settings")) ? "/" : loggedIn && path === "/" ? "/trips" : null;
  if (to) {
    const redirect = NextResponse.redirect(new URL(to, request.url));
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c)); // keep a refreshed session
    return redirect;
  }
  return response;
}

export const config = {
  // Skip static files and images (img: private images, checked by their signed link, not the session).
  matcher: ["/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|img$|.*\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
