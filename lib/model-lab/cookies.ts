/**
 * Writes a long-lived cookie from the browser. Used for view preferences only.
 * The value is encoded: a raw `;` would end the cookie at the first pair, and the
 * server decodes it when it reads the cookie.
 */
export function setPreferenceCookie(name: string, value: string): void {
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=31536000; samesite=lax`
}
