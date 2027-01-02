const DEFAULT_PATH = '/dashboard'
// Only used to resolve relative paths; never appears in the result
const BASE = 'http://base.invalid'

/** Returns `next` if it is a path on this site, otherwise the default page. */
export function safeNextPath(next: string | null): string {
  // Browsers read "\" as "/" and drop tabs and newlines, so reject both outright
  if (!next || !next.startsWith('/') || next.startsWith('//') || /[\\\u0000-\u001f\u007f]/.test(next)) return DEFAULT_PATH

  const url = new URL(next, BASE)
  const path = url.pathname + url.search + url.hash
  // "//host" leaves the site, including when dot segments collapse into it
  return url.origin === BASE && !path.startsWith('//') ? path : DEFAULT_PATH
}
