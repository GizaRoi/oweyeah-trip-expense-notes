import "server-only";
// Links to private images (QR codes, receipts) that stay the same for a week, so the browser keeps its copy instead of
// downloading every QR again on each visit (Supabase's own signed URLs change on every page load). The server signs
// path + expiry after its own access check; app/img/route.ts checks the signature and serves the file.
import { createHmac, timingSafeEqual } from "node:crypto";

const WEEK = 7 * 24 * 60 * 60;
// Our names only: <trip id>/<member id or "receipts">/<uuid>.<jpg|png>
export const IMAGE_PATH = /^[0-9a-f-]{36}\/(?:[0-9a-f-]{36}|receipts)\/[0-9a-f-]{36}\.(?:jpg|png)$/;

// The service role key never leaves the server, so it doubles as the signing secret (no extra secret to manage).
const sign = (path: string, e: number) =>
  createHmac("sha256", `img:${process.env.SUPABASE_SERVICE_ROLE_KEY}`).update(`${path}\n${e}`).digest("base64url");

/** Same link all week; it works for 7 to 14 days. Null without the key (local dev without it). */
export function imageLink(path: string, now = Date.now() / 1000): string | null {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY || !IMAGE_PATH.test(path)) return null;
  const e = (Math.floor(now / WEEK) + 2) * WEEK;
  return `/img?${new URLSearchParams({ p: path, e: String(e), s: sign(path, e) })}`;
}

/** Seconds the link has left, or null when it's forged, malformed or expired. */
export function checkLink(path: string, e: string, s: string, now = Date.now() / 1000): number | null {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY || !IMAGE_PATH.test(path) || !/^\d{1,12}$/.test(e)) return null;
  const left = Math.floor(Number(e) - now);
  if (left <= 0) return null;
  const want = Buffer.from(sign(path, Number(e)));
  const got = Buffer.from(s);
  return got.length === want.length && timingSafeEqual(got, want) ? left : null;
}
