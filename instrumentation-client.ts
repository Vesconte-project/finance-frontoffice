/**
 * Client instrumentation. Runs after the document loads and before React
 * hydration, so the delegated capture is listening before the user can click
 * anything, and on every route including ones that render no client component.
 *
 * Keep this file cheap. Next.js warns in development when client
 * instrumentation takes longer than 16ms to initialise.
 */

import { installGlobalTelemetry, recordNavigationType } from '@/lib/analytics'
import { countNavigation } from '@/lib/navigation-start'
import { showStoredTheme } from '@/lib/theme-store'

try {
  showStoredTheme()
} catch {
  // The page still opens, in the browser's own theme until it is drawn.
}

try {
  installGlobalTelemetry()
} catch {
  // A failure to install telemetry must not stop the app from booting.
}

/**
 * Fires as a navigation begins. This records how the navigation started and
 * emits nothing of its own: the committed `page_view` picks the value up, so a
 * link click is not counted once here and again by the delegated capture.
 * Without this, a back button and a link click would look identical.
 * It also counts them, for what must not act on a reader who is leaving.
 */
export function onRouterTransitionStart(
  url: string,
  navigationType: 'push' | 'replace' | 'traverse'
) {
  countNavigation(url)
  try {
    recordNavigationType(navigationType)
  } catch {
    // Ignore.
  }
}
