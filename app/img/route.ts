// Serves a private image to whoever has a link the server signed (lib/img-link.ts). The browser may keep it for the
// rest of the link's life: our image paths are random and a file is never changed, only deleted.
import { checkLink } from "@/lib/img-link";
import { logError } from "@/lib/errors";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  const p = q.get("p") ?? "";
  const left = checkLink(p, q.get("e") ?? "", q.get("s") ?? "");
  const admin = createAdminClient();
  if (left === null || !admin) return new Response("Not found", { status: 404 });
  const file = await admin.storage.from("pay").download(p);
  if (file.error) {
    if ((file.error as { status?: number }).status !== 400 && (file.error as { status?: number }).status !== 404) logError(file.error);
    return new Response("Not found", { status: 404 }); // e.g. deleted since the page loaded
  }
  return new Response(file.data, {
    headers: {
      "Content-Type": p.endsWith(".png") ? "image/png" : "image/jpeg",
      // private: only this browser keeps it, never a shared cache, so a deleted image stops loading for everyone else.
      "Cache-Control": `private, max-age=${left}, immutable`,
    },
  });
}
