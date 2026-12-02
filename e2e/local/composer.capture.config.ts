import { defineConfig, devices } from '@playwright/test'

/**
 * Opt-in captures of the composer for a contact sheet (never in CI). Runs against a
 * server the caller started (PLAYWRIGHT_BASE_URL) with MODEL_LAB_FIXTURES=true.
 * CAPTURE_PHASE is `before` or `after`; CAPTURE_DIR is where the PNGs go.
 */
export default defineConfig({
  testDir: '.',
  testMatch: 'composer-capture.spec.ts',
  workers: 1,
  retries: 0,
  reporter: [['line']],
  outputDir: process.env.CAPTURE_DIR ? `${process.env.CAPTURE_DIR}/.results` : 'test-results/composer-capture',
  use: { ...devices['Desktop Chrome'], baseURL: process.env.PLAYWRIGHT_BASE_URL, trace: 'off', video: 'off', screenshot: 'off' },
})
