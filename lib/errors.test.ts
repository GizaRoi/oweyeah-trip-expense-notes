import { describe, expect, it, vi } from "vitest";
import { errorText, logError } from "./errors";

vi.spyOn(console, "error").mockImplementation(() => {});

describe("errorText", () => {
  it("shows messages our SQL raises on purpose", () => {
    expect(errorText({ error: { code: "P0001", message: "This invite link expired. Ask for a new one" }, status: 400 })).toBe(
      "This invite link expired. Ask for a new one",
    );
  });
  it("hides everything else", () => {
    const raw = { code: "PGRST202", message: "Could not find the function public.create_invite(p_member, p_trip) in the schema cache" };
    expect(errorText({ error: raw, status: 404 })).toBe("Something went wrong. Try again.");
    expect(errorText({ error: { code: "42501", message: "permission denied for table trips" }, status: 403 })).not.toContain("trips");
  });
  it("tells no connection apart", () => {
    expect(errorText({ error: { code: "", message: "TypeError: Failed to fetch" }, status: 0 })).toBe("No connection. Try again.");
  });
  it("uses known codes first, and is empty without an error", () => {
    expect(errorText({ error: { code: "23505", message: "duplicate key" } }, { "23505": "Two people have the same name" })).toBe(
      "Two people have the same name",
    );
    expect(errorText({ error: null })).toBe("");
  });
});

it("logError keeps row details out of the logs", () => {
  const spy = vi.mocked(console.error);
  spy.mockClear();
  logError({ code: "23514", message: "violates check constraint", details: "Failing row contains (gwen, 09171234567)" });
  expect(spy.mock.calls.flat().join(" ")).not.toContain("0917");
  expect(spy.mock.calls[0][0]).toBe("[23514] violates check constraint");
});
