"use client";
// Vercel Web Analytics (visits) and Speed Insights (load times on real phones). No cookies. Addresses are
// redacted first (lib/redact.ts), so link tokens never reach Vercel's dashboard.
import { Analytics as VercelAnalytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { redactUrl } from "@/lib/redact";

export function Analytics() {
  return (
    <>
      <VercelAnalytics beforeSend={(e) => ({ ...e, url: redactUrl(e.url) })} />
      <SpeedInsights beforeSend={(e) => ({ ...e, url: redactUrl(e.url) })} />
    </>
  );
}
