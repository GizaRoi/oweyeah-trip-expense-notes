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
