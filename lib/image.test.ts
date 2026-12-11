import { describe, expect, it } from "vitest";
import { MAX_IMAGE_BYTES, checkImage } from "./image";

const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46]);
const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);
const html = new TextEncoder().encode("<script>alert(1)</script>");

describe("checkImage", () => {
  it("accepts real JPEGs and PNGs with a matching name, any case", () => {
    expect(checkImage("gcash.jpg", jpeg)).toEqual({ contentType: "image/jpeg", ext: "jpg" });
    expect(checkImage("GCASH.JPEG", jpeg)).toEqual({ contentType: "image/jpeg", ext: "jpg" });
    expect(checkImage("bpi qr.png", png)).toEqual({ contentType: "image/png", ext: "png" });
    expect(checkImage("receipt.final.jpg", jpeg)).toEqual({ contentType: "image/jpeg", ext: "jpg" });
  });

  it("rejects other or trailing extensions", () => {
    for (const name of ["qr.jpeg.blabla", "qr.jpg.exe", "qr.png.html", "qr.svg", "qr.gif", "qr.webp", "qr.heic", "qr", "qr.", ".jpg.", "qr.jpg "])
      expect(checkImage(name, jpeg), name).toEqual({ error: "Only .jpg, .jpeg or .png images" });
  });

  it("rejects content that isn't what the name says", () => {
    expect(checkImage("qr.jpg", html)).toHaveProperty("error", "That file isn't a real JPG or PNG image");
    expect(checkImage("qr.png", jpeg)).toHaveProperty("error"); // a JPEG renamed .png
    expect(checkImage("qr.jpg", png)).toHaveProperty("error");
    expect(checkImage("qr.jpg", jpeg.slice(0, 2))).toHaveProperty("error");
  });

  it("rejects empty and oversized files", () => {
    expect(checkImage("qr.jpg", new Uint8Array())).toHaveProperty("error", "That file is empty");
    const big = new Uint8Array(MAX_IMAGE_BYTES + 1);
    big.set(jpeg);
    expect(checkImage("qr.jpg", big)).toHaveProperty("error", "That image is too big. Pick a smaller one.");
  });
});
