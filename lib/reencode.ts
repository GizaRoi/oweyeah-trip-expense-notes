// Browser only. Redraws a picked photo before upload: drops location and other metadata (EXIF), shrinks big
// photos, and turns formats the browser can read (an iPhone's HEIC, in Safari) into a plain JPEG or PNG.
import { IMAGE_ACCEPT, MAX_IMAGE_BYTES } from "./image";

export { IMAGE_ACCEPT };

// Longest side, in pixels. 1600 keeps a QR that fills only a fifth of a full-screen screenshot scannable (at 1000 it
// stopped scanning) and a receipt readable, still ~20–150 KB as JPEG.
export const MAX_SIDE = { qr: 1600, receipt: 1600 } as const;

export async function reencode(file: File, maxSide: number): Promise<File | { error: string }> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    return { error: "This photo format isn't supported. Take a screenshot of it and upload that." };
  }
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff"; // see-through parts of a PNG would turn black in a JPEG (and break a QR code)
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  // Always JPEG: a QR screenshot drops from ~1 MB as PNG to ~100 KB and still scans the same.
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.8));
  if (!blob) return { error: "Couldn't read that image. Try another one." };
  if (blob.size > MAX_IMAGE_BYTES) return { error: "That image is too big. Pick a smaller one." };
  return new File([blob], "image.jpg", { type: "image/jpeg" });
}
