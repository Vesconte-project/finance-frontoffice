import { defineConfig, devices } from '@playwright/test'

/**
 * Opt-in captures of the Model Lab IA for a contact sheet (never in CI). Runs against
 * a server the caller started (PLAYWRIGHT_BASE_URL) built with a Clerk Development
 * publishable key, because the account menu only exists signed in. CAPTURE_PHASE is
 * `before` (old /models routes) or `after`; CAPTURE_DIR is where the PNGs go.
 */
export default defineConfig({
  testDir: '.',
  testMatch: 'model-lab-ia-capture.spec.ts',
  workers: 1,
  retries: 0,
  reporter: [['line']],
  outputDir: process.env.CAPTURE_DIR ? `${process.env.CAPTURE_DIR}/.results` : 'test-results/model-lab-ia-capture',
  use: { ...devices['Desktop Chrome'], baseURL: process.env.PLAYWRIGHT_BASE_URL, trace: 'off', video: 'off', screenshot: 'off' },
})
