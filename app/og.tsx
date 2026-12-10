// Link preview images (Open Graph): one look for every card. Only what the link itself already shows goes on it.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { iconSvg } from "@/lib/icon";

const ICON = `data:image/svg+xml;base64,${Buffer.from(iconSvg()).toString("base64")}`;

export const OG_SIZE = { width: 1200, height: 630 };

// The name is set in Baloo 2, like on the landing page: only its 7 letters are fetched (Google Fonts sends TTF to
// non-browser clients, which ImageResponse needs). Passing any font drops the default (Geist, which has ₱), so
// Geist is passed too, from the copy Next ships. If either fails, the card uses the default font throughout.
type Font = { name: string; data: ArrayBuffer | Buffer; weight: 400 | 700; style: "normal" };
let fonts: Promise<Font[]> | undefined;
function loadFonts() {
  return (fonts ??= Promise.all([
    readFile(join(process.cwd(), "node_modules/next/dist/compiled/@vercel/og/Geist-Regular.ttf")),
    loadBaloo(),
  ])
    .then(([geist, baloo]): Font[] => [
      { name: "Geist", data: geist, weight: 400, style: "normal" },
      { name: "Baloo", data: baloo, weight: 700, style: "normal" },
    ])
    .catch(() => ((fonts = undefined), [])));
}
function loadBaloo() {
  return fetch("https://fonts.googleapis.com/css2?family=Baloo+2:wght@700&text=OweYeah")
    .then((r) => r.text())
    .then((css) => {
      const url = css.match(/src: url\((.+?)\) format\('(?:opentype|truetype)'\)/)?.[1];
      if (!url) throw new Error("no TTF in Google Fonts CSS");
      return fetch(url).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`font ${r.status}`))));
    });
}

export async function ogCard(title: string, line: string) {
  const loaded = await loadFonts();
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 80, background: "linear-gradient(#fdf3ea, #ffffff 60%)", color: "#1c1917", fontFamily: "Geist" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 20, fontSize: 48, color: "#16a34a", fontFamily: "Baloo", fontWeight: 700 }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- ImageResponse draws plain <img> */}
          <img src={ICON} width={72} height={72} alt="" />
          OweYeah
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ fontSize: 84, lineHeight: 1.1, overflow: "hidden", maxHeight: 190 }}>{title}</div>
          <div style={{ fontSize: 40, color: "#78716c" }}>{line}</div>
        </div>
      </div>
    ),
    { ...OG_SIZE, ...(loaded.length && { fonts: loaded }) },
  );
}
