// Link preview images (Open Graph): one look for every card. Only what the link itself already shows goes on it.
import { ImageResponse } from "next/og";

export const OG_SIZE = { width: 1200, height: 630 };

export function ogCard(title: string, line: string) {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 80, background: "linear-gradient(#fdf3ea, #ffffff 60%)", color: "#1c1917" }}>
        <div style={{ fontSize: 40, color: "#16a34a" }}>OweYeah</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ fontSize: 84, lineHeight: 1.1, overflow: "hidden", maxHeight: 190 }}>{title}</div>
          <div style={{ fontSize: 40, color: "#78716c" }}>{line}</div>
        </div>
      </div>
    ),
    OG_SIZE,
  );
}
