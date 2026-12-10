import { expect, it } from "vitest";
import { hint } from "./hint";

const members = [{ name: "roi" }, { name: "gwen" }, { name: "ghee" }, { name: "louise", aliases: ["lou"] }];
const h = (s: string) => hint(s, members);

it("suggests paid after the payers", () => {
  expect(h("roi ")).toBe("paid");
  expect(h("roi and gwen ")).toBe("paid");
  expect(h("roi & lou ")).toBe("paid");
  expect(h("roi pa")).toBe("id");
  expect(h("roi p")).toBe("aid");
  expect(h("roi paid ")).toBe(null);
  expect(h("dinner ")).toBe(null);
});

it("completes a member name when only one fits", () => {
  expect(h("gw")).toBe("en");
  expect(h("roi paid grab 500 only roi lo")).toBe("uise");
  expect(h("g")).toBe(null); // too short
  expect(h("roi paid grab 500 only gh")).toBe("ee");
  expect(h("roi paid grab 500 only roi")).toBe(null); // already a name
});

it("waits until only one name fits (gwen and gwyneth)", () => {
  const two = [{ name: "gwen" }, { name: "gwyneth" }, { name: "roi" }];
  expect(hint("gw", two)).toBe(null);
  expect(hint("gwe", two)).toBe("n");
  expect(hint("gwy", two)).toBe("neth");
  expect(hint("roi paid grab 500 only gwen", two)).toBe(null);
});

it("stays quiet in notes, comments and quotes", () => {
  expect(h("# gw")).toBe(null);
  expect(h("roi paid grab 500 (with gw")).toBe(null);
  expect(h('roi paid "dinner with gw')).toBe(null);
  expect(h("roi paid grab 500 (thx) only gw")).toBe("en");
  expect(h("")).toBe(null);
});
