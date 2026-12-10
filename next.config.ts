import type { NextConfig } from "next";

// Security headers on every page. Scripts and styles may be inline (Next writes inline scripts; nonces would make every
// page dynamic), but only from this site; data goes only to this site and Supabase; no page can be framed elsewhere.
// shortcut: 'unsafe-inline' scripts, move to nonces if the app ever shows HTML that people write.
const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: ${supabase}`,
  `connect-src 'self' ${supabase} ${supabase.replace(/^http/, "ws")}`,
  "font-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
        ],
      },
    ];
  },
  // Preview tags (og:*) go in <head> for every visitor, not only the crawlers Next knows: Messenger's link preview
  // reads only the head and doesn't say it's a bot. Costs /s and /m one small title lookup before the page streams.
  htmlLimitedBots: /.*/,
  cacheComponents: true,
  partialPrefetching: true,
  // Payment QR and receipt uploads (lib/image.ts caps them at 4 MB; Vercel refuses requests over 4.5 MB).
  experimental: { serverActions: { bodySizeLimit: "4.5mb" } },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
