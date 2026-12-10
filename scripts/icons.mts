// Writes the icon files from lib/icon.ts. Run after changing the icon: node scripts/icons.mts
import { writeFileSync } from "node:fs";
import sharp from "sharp"; // comes with Next
import { iconSvg } from "../lib/icon.ts";

const png = (shape: Parameters<typeof iconSvg>[0], size: number) =>
  sharp(Buffer.from(iconSvg(shape)), { density: (72 * size) / 100 }).resize(size, size).png().toBuffer();

writeFileSync("app/icon.svg", iconSvg("rounded"));
writeFileSync("app/apple-icon.png", await png("square", 180));
writeFileSync("public/icon-192.png", await png("rounded", 192));
writeFileSync("public/icon-512.png", await png("rounded", 512));
writeFileSync("public/icon-maskable-512.png", await png("maskable", 512));

// favicon.ico for old browsers: one 32px PNG inside an ICO header.
const p = await png("rounded", 32);
const head = Buffer.alloc(22);
head.writeUInt16LE(1, 2); // type: icon
head.writeUInt16LE(1, 4); // one image
head.writeUInt8(32, 6);
head.writeUInt8(32, 7);
head.writeUInt16LE(1, 10); // planes
head.writeUInt16LE(32, 12); // bits per pixel
head.writeUInt32LE(p.length, 14);
head.writeUInt32LE(22, 18); // image starts after the header
writeFileSync("app/favicon.ico", Buffer.concat([head, p]));
