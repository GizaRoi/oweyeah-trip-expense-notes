/** What analytics may see of a page address: the kind of page, never a link's secret. The token in /m/, /s/ and
 * /invite/ (anyone holding it gets in) and the trip id are replaced, and the query (?code=… on sign-in) is dropped. */
export function redactUrl(url: string): string {
  const u = new URL(url);
  u.pathname = u.pathname.replace(/^\/(m|s|invite)\/[^/]+/, "/$1/[token]").replace(/^\/trips\/(?!new(\/|$))[^/]+/, "/trips/[id]");
  u.search = "";
  u.hash = "";
  return u.toString();
}
