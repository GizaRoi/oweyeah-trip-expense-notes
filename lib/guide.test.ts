import { expect, it } from "vitest";
import { SAMPLE_NAMES, TOPICS, withNames } from "./guide";
import { parseNotes } from "./parse";

const members = [...SAMPLE_NAMES, "louise"].map((name) => ({ name, aliases: [] }));

it("every guide example reads without a ?", () => {
  for (const ex of TOPICS.flatMap((t) => t.examples)) {
    const [entry] = parseNotes(withNames(ex.line, SAMPLE_NAMES), members);
    expect(entry.type, ex.line).toBe(ex.line.startsWith("#") ? "note" : "expense");
  }
});
