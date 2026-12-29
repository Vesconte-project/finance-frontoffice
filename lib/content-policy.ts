import { chatFrameOrigin } from './assistant/addresses'

// The hosts Clerk documents for the frames of its sign-in. Checkout and the billing
// portal are Stripe pages that the browser navigates to.
const SIGN_IN_FRAMES = 'https://challenges.cloudflare.com https://*.protect.clerk.com'

/**
 * The policy of every page: its frames are this site's, the chat's where it has an address, and the
 * sign-in's hosts. The page that ends the chat's login sends its own (components/assistant/frame/document.ts).
 */
export function contentPolicy(): string {
  const frames = ["'self'", chatFrameOrigin(), SIGN_IN_FRAMES].filter(Boolean).join(' ')
  return `frame-ancestors 'self'; object-src 'none'; base-uri 'self'; frame-src ${frames}`
}
