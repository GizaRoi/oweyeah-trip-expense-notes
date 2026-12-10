// The app icon ("Oy": an O with a green y), drawn on a 100×100 grid. One source for the favicon, the
// home-screen PNGs (scripts/icons.ts) and the link-preview cards.
const CREAM = "#fdf3ea";

/** rounded: corners cut (favicon, cards). square: full bleed (iOS rounds it). maskable: art shrunk into Android's safe circle. */
export function iconSvg(shape: "rounded" | "square" | "maskable" = "rounded"): string {
  // The y's far ends reach ~51 from the center; Android may crop to a circle of 40, so maskable art is scaled 0.76.
  const art = shape === "maskable" ? ' transform="translate(50 50) scale(0.76) translate(-50 -50)"' : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
<rect width="100" height="100"${shape === "rounded" ? ' rx="22"' : ""} fill="${CREAM}"/>
<g${art}>
<circle cx="50" cy="50" r="27" fill="${CREAM}" stroke="#1c1917" stroke-width="9"/>
<g transform="translate(2 2.7)" fill="none" stroke="#22b04b" stroke-width="10" stroke-linecap="round" stroke-linejoin="round">
<path d="M14 28 C22 23 32 24 34 32 L34 41 C34 51 48 53 59.2 46"/>
<path d="M82 16 L47 62 C40 74 30 82 20 77"/>
</g>
</g>
</svg>
`;
}
