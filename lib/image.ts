// Uploads (payment QRs, receipts) must be real JPEG or PNG files. Checked on the phone for quick feedback,
// and again on the server, which is the check that counts: names and MIME types are whatever the sender says.

// The phone shrinks images to ~100–300 KB first, so 1 MB only stops files sent around the app (free storage is 1 GB).
export const MAX_IMAGE_BYTES = 1024 * 1024;
// For <input type="file" accept>. Listing only JPEG and PNG also makes iPhones convert HEIC photos to JPEG when picked.
export const IMAGE_ACCEPT = ".jpg,.jpeg,.png,image/jpeg,image/png";

type Kind = "jpeg" | "png";

/** The file's last extension only: "qr.jpeg.blabla" → "blabla", so it fails. */
function kindFromName(name: string): Kind | null {
  const m = /\.([a-z]+)$/i.exec(name);
  const ext = m?.[1].toLowerCase();
  return ext === "jpg" || ext === "jpeg" ? "jpeg" : ext === "png" ? "png" : null;
}

/** What the first bytes say the file really is. */
function kindFromBytes(b: Uint8Array): Kind | null {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpeg";
  const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (b.length >= 8 && png.every((x, i) => b[i] === x)) return "png";
  return null;
}

/**
 * The name must end in .jpg, .jpeg or .png, the content must really be that format, and the two must agree.
 * Returns the content type to store it under; the stored file gets our own name, never the sender's.
 */
export function checkImage(
  name: string,
  bytes: Uint8Array,
): { contentType: "image/jpeg" | "image/png"; ext: "jpg" | "png" } | { error: string } {
  if (!bytes.length) return { error: "That file is empty" };
  if (bytes.length > MAX_IMAGE_BYTES) return { error: "That image is too big. Pick a smaller one." };
  const byName = kindFromName(name);
  if (!byName) return { error: "Only .jpg, .jpeg or .png images" };
  const byBytes = kindFromBytes(bytes);
  if (byBytes !== byName) return { error: "That file isn't a real JPG or PNG image" };
  return byBytes === "jpeg" ? { contentType: "image/jpeg", ext: "jpg" } : { contentType: "image/png", ext: "png" };
}
