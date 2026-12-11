import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { checkLink, imageLink } = await import("./img-link");

const path = "11111111-2222-3333-4444-555555555555/66666666-7777-8888-9999-000000000000/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee.jpg";
const parts = (url: string) => Object.fromEntries(new URL(url, "https://x").searchParams) as { p: string; e: string; s: string };
const now = 1_765_000_000; // a moment in Dec 2025

beforeEach(() => vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "test-key"));

describe("image links", () => {
  it("round-trips, and stays the same all week", () => {
    const link = imageLink(path, now)!;
    const { p, e, s } = parts(link);
    expect(p).toBe(path);
    const left = checkLink(p, e, s, now)!;
    expect(left).toBeGreaterThan(7 * 86400);
    expect(left).toBeLessThanOrEqual(14 * 86400);
    const week = Math.floor(now / 604800) * 604800;
    expect(imageLink(path, week + 1)).toBe(imageLink(path, week + 604799));
    expect(imageLink(path, week + 604800)).not.toBe(link);
  });

  it("refuses forged, changed, expired and odd links", () => {
    const { p, e, s } = parts(imageLink(path, now)!);
    expect(checkLink(p, e, s.replace(/^./, (c) => (c === "A" ? "B" : "A")), now)).toBeNull();
    expect(checkLink(p.replace(".jpg", ".png"), e, s, now)).toBeNull(); // another file
    expect(checkLink(p, String(Number(e) + 604800), s, now)).toBeNull(); // longer life
    expect(checkLink(p, e, s, Number(e) + 1)).toBeNull(); // expired
    expect(checkLink("../secrets/x.jpg", e, s, now)).toBeNull();
    expect(imageLink("trip/receipts/x.jpg", now)).toBeNull(); // not one of our names
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "other-key"); // a link from another server doesn't work here
    expect(checkLink(p, e, s, now)).toBeNull();
  });
});
