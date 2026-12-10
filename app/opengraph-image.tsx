import { OG_SIZE, ogCard } from "./og";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "OweYeah: log trip expenses like a note";

export default function Image() {
  return ogCard("Log trip expenses like a note", "Get the fewest transfers to settle up");
}
