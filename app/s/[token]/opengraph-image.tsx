import { connection } from "next/server";
import { OG_SIZE, ogCard } from "@/app/og";
import { publicPreview } from "./preview";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "Who owes who on this trip";

export default async function Image({ params }: { params: Promise<{ token: string }> }) {
  await connection(); // live numbers, per request
  const p = await publicPreview((await params).token);
  return p ? ogCard(p.title, p.line) : ogCard("OweYeah", "This link doesn't work anymore");
}
