/**
 * The suite signs nobody in, so CI runs it without a Clerk secret key (docs/qa/browser-qa.md). The
 * SDK does not start without one, and this value takes its place; it opens nothing.
 */
export const WITHOUT_CLERK_SECRET = process.env.CLERK_SECRET_KEY === 'sk_test_without_secret'

/**
 * A browser Clerk already knows, saved by the runtime check for every test after it. The middleware
 * sends a browser it does not know to Clerk's handshake, and without the secret key each page opens
 * only after three of those have failed.
 */
export const CLERK_BROWSER = 'playwright/.auth/clerk-browser.json'
