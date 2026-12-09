// Browser only. Redraws a picked photo before upload: drops location and other metadata (EXIF), shrinks big
// photos, and turns formats the browser can read (an iPhone's HEIC, in Safari) into a plain JPEG or PNG.
import { IMAGE_ACCEPT, MAX_IMAGE_BYTES } from "./image";

export { IMAGE_ACCEPT };

const MAX_SIDE = 2000; // plenty to scan a QR or read a receipt

export async function reencode(file: File): Promise<File | { error: string }> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    return { error: "This photo format isn't supported. Take a screenshot of it and upload that." };
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  // PNG stays PNG (QR screenshots: sharp edges); everything else becomes JPEG.
  const png = file.type === "image/png";
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, png ? "image/png" : "image/jpeg", 0.88));
  if (!blob) return { error: "Couldn't read that image. Try another one." };
  if (blob.size > MAX_IMAGE_BYTES) return { error: "Pick an image under 4 MB" };
  return new File([blob], png ? "image.png" : "image.jpg", { type: blob.type });
}
