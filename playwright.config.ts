import { defineConfig, devices } from '@playwright/test'
import { FRAME } from './e2e/fixtures/frame'

const externalBaseUrl = process.env.PLAYWRIGHT_BASE_URL?.trim()
// The browser addresses the app server as localhost, and the app server does not
// pin a loopback hostname, because Next 16 middleware normalizes loopback
// request origins to localhost. Pinning 127.0.0.1 left the router comparing
// localhost against its literal init URL, so an internal middleware rewrite was
// misclassified as external and network-proxied back into the same server.
// Keeping both names aligned avoids that. The fixture backend is unaffected:
// nothing rewrites through it.
const baseURL = externalBaseUrl || 'http://localhost:3100'
const stubBaseUrl = `http://127.0.0.1:${process.env.E2E_BACKEND_STUB_PORT || 3101}`

// Frontend QA sets PLAYWRIGHT_SERVER_MODE=production so the browser suite runs
// against the production build `qa:frontend` has just produced, which is the
// runtime Vercel actually serves. The switch is explicit rather than keyed off
// CI, so a runner and a laptop can each choose either mode deliberately.
// Absent the variable, local `qa:browser` keeps using `next dev` exactly as
// before.
const useProductionServer = process.env.PLAYWRIGHT_SERVER_MODE?.trim() === 'production'

// The synthetic origin exposes native contracts; it has no shared-secret mode.
const appServerEnv = {
  BACKEND_BASE_URL: stubBaseUrl,
  NEXT_PUBLIC_CLERK_KEYLESS_DISABLED: 'true',
  MODEL_LAB_FIXTURES: 'true',
  // The chat's frame, on an address of its own. A production build has it in its pages' policy
  // already, so `npm run build` is given the same one (`qa:frontend`, frontend-qa.yml).
  ASSISTANT_FRAME_ORIGIN: FRAME,
  // The PromptPanel state gallery at /qa/states (never on Vercel Production).
  STATE_GALLERY: 'true',
  // E2E_PLATFORM=1 reads rankings through the platform session, as production
  // does once it is on: signed out, the account refusal is a 401 and the ranking
  // shows its locked state (e2e/picks-gate.spec.ts). No Clerk runs here, so
  // nobody is signed in.
  ...(process.env.E2E_PLATFORM === '1' ? { NEXT_PUBLIC_PLATFORM_API_ENABLED: 'true' } : {}),
}

const appServer = useProductionServer
  ? {
      // `npm run build` writes to the default .next directory, so this mode
      // must not override NEXT_DIST_DIR or `next start` would find no build.
      command: 'npm run start -- --port 3100',
      env: appServerEnv,
    }
  : {
      command: 'npm run dev -- --port 3100',
      env: { NEXT_DIST_DIR: '.next-playwright', ...appServerEnv },
    }

export default defineConfig({
  testDir: './e2e',
  testIgnore: '**/local/**',
  outputDir: 'test-results',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  // A systemic auth/runtime failure must not turn 201 tests into 400+ attempts.
  retries: 0,
  maxFailures: process.env.CI ? 3 : 0,
  // Stops a run that hangs. A shard needs half of it: the slowest runners take one and a half times the usual.
  globalTimeout: process.env.CI ? 15 * 60_000 : 0,
  // Keep the local Next server responsive while several image/canvas routes
  // compile and Clerk hydrates. CI runs one in each shard: two bring out more
  // of the tests that depend on how fast an answer comes. Tests that run together
  // share that server and the stub backend (docs/qa/browser-qa.md, "What tests share").
  workers: process.env.CI ? 1 : 2,
  reporter: [['line'], ['html', { open: 'never' }], ['json', { outputFile: 'test-results/browser-results.json' }]],
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [
    { name: 'runtime', testMatch: '**/setup/*.setup.ts' },
    {
      name: 'chromium',
      testIgnore: ['**/local/**', '**/setup/**'],
      dependencies: ['runtime'],
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  // The fixture backend starts first: the market atlas page fetches its atlas
  // server-side, so the Next server must be able to reach it from the first
  // request. It serves repository-owned synthetic data only, and needs no
  // credentials and no external host.
  webServer: externalBaseUrl
    ? undefined
    : [
        {
          command: 'node scripts/e2e-backend-stub.mjs',
          url: `${stubBaseUrl}/health`,
          reuseExistingServer: false,
          timeout: 30_000,
          stdout: 'pipe',
          stderr: 'pipe',
          gracefulShutdown: {
            signal: 'SIGTERM',
            timeout: 5_000,
          },
        },
        {
          command: `node assistant-frame/serve.mjs ${new URL(FRAME).port}`,
          env: { NEXT_PUBLIC_APP_URL: baseURL },
          url: FRAME,
          reuseExistingServer: false,
          timeout: 30_000,
          stdout: 'pipe',
          stderr: 'pipe',
          gracefulShutdown: {
            signal: 'SIGTERM',
            timeout: 5_000,
          },
        },
        {
          ...appServer,
          url: baseURL,
          reuseExistingServer: false,
          timeout: 120_000,
          stdout: 'pipe',
          stderr: 'pipe',
          gracefulShutdown: {
            signal: 'SIGTERM',
            timeout: 5_000,
          },
        },
      ],
})
