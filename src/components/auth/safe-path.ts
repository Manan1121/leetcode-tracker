const HOME = "/today";

/**
 * Where to go after signing in. Accepts a path on this site, or an absolute URL
 * on `origin`; anything else goes to Today, so the link can't send people away.
 */
export function safePath(value: string | undefined, origin: string): string {
  if (!value) return HOME;
  try {
    const url = new URL(value, origin);
    if (url.origin !== origin) return HOME;
    const path = url.pathname + url.search + url.hash;
    // "//host" and "/\host" are read by browsers as another site.
    if (!path.startsWith("/") || path.startsWith("//") || path.startsWith("/\\")) return HOME;
    return /^\/(login|register)\b/.test(path) ? HOME : path;
  } catch {
    return HOME;
  }
}
