import { expect, test } from "vitest";
import { redactUrl } from "./redact";

test.each([
  ["https://oweyeah.vercel.app/m/abc123def", "https://oweyeah.vercel.app/m/[token]"],
  ["https://oweyeah.vercel.app/s/529cb8/opengraph-image?v=6", "https://oweyeah.vercel.app/s/[token]/opengraph-image"],
  ["https://oweyeah.vercel.app/invite/XYZ#top", "https://oweyeah.vercel.app/invite/[token]"],
  ["https://oweyeah.vercel.app/trips/2f1c-uuid/people", "https://oweyeah.vercel.app/trips/[id]/people"],
  ["https://oweyeah.vercel.app/trips/new", "https://oweyeah.vercel.app/trips/new"],
  ["https://oweyeah.vercel.app/trips?tab=archived", "https://oweyeah.vercel.app/trips"],
  ["https://oweyeah.vercel.app/auth/callback?code=secret", "https://oweyeah.vercel.app/auth/callback"],
  ["https://oweyeah.vercel.app/", "https://oweyeah.vercel.app/"],
])("%s", (url, want) => expect(redactUrl(url)).toBe(want));
