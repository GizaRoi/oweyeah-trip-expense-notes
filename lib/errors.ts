// What a Supabase error may show on screen. Raw messages name tables, functions and columns, so they never do.

type Res = { error: { code?: string; message: string } | null; status?: number };

/**
 * Only messages our own SQL functions raise on purpose (`raise exception`, code P0001) are written for people.
 * Everything else gets a generic line that still tells "no connection" apart from "the server said no".
 */
export function errorText({ error, status }: Res, known: Record<string, string> = {}): string {
  if (!error) return "";
  if (process.env.NODE_ENV !== "production") console.error(error);
  if (error.code && known[error.code]) return known[error.code];
  if (error.code === "P0001") return error.message;
  if (status === 0 || globalThis.navigator?.onLine === false) return "No connection. Try again.";
  return "Something went wrong. Try again.";
}

/**
 * Server log line for an unexpected failure. Only the code, message and where it happened: Postgres puts the failing
 * row (names, GCash numbers, note text) in `details`, which must not end up in the logs.
 */
export function logError(e: unknown) {
  const err = (e ?? {}) as { code?: string; message?: string; stack?: string };
  console.error(`[${err.code ?? "error"}] ${err.message ?? String(e)}`, err.stack?.split("\n").slice(1, 4).join("\n") ?? "");
}
