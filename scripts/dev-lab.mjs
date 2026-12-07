// `npm run dev:lab`: the Model Lab on synthetic data, with no backend and no Docker.
//
// Starts the repository's fixture backend (scripts/e2e-backend-stub.mjs, so the ticker
// search has its index) and then `next dev` in Model Lab fixture mode. The site's Clerk
// middleware and provider need Clerk Development keys (pk_test_/sk_test_) in the process
// environment or the private .env.local, as browser QA does; keyless provisioning stays
// off and Production keys are refused. The Lab itself never calls Clerk. Fixed ports,
// documented in docs/operations/model-lab-local.md: the app on http://localhost:3000 and the stub
// on 127.0.0.1:3102 (the browser QA owns 3100 and 3101). A port in use is an error,
// never a different port. Ctrl+C stops both. Not for browser QA: use `npm run qa:browser`.
import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const { loadEnvConfig } = require('@next/env')
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
// The same files `next dev` reads, so the check below sees what Next will see.
loadEnvConfig(root, true)
const publicKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.trim()
const secretKey = process.env.CLERK_SECRET_KEY?.trim()
if (!publicKey?.startsWith('pk_test_') || !secretKey?.startsWith('sk_test_')) {
  console.error('[dev:lab] Clerk Development keys (pk_test_, sk_test_) are required in the environment or .env.local; Production keys are refused. See docs/operations/model-lab-local.md.')
  process.exit(1)
}
const APP_PORT = '3000'
const STUB_PORT = '3102'
const stubUrl = `http://127.0.0.1:${STUB_PORT}`

const children = new Set()
let stopping = false
let killTimer = null
function stop(code = 0) {
  process.exitCode ||= code
  if (stopping) return
  stopping = true
  for (const child of children) if (child.exitCode === null && child.signalCode === null) child.kill('SIGTERM')
  // A child that ignores SIGTERM is killed after 5 s, so nothing outlives this script.
  killTimer = setTimeout(() => {
    for (const child of children) if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL')
  }, 5_000)
}
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => stop(0))
process.on('uncaughtException', (error) => {
  console.error('[dev:lab]', error)
  stop(1)
})
process.on('unhandledRejection', (error) => {
  console.error('[dev:lab]', error)
  stop(1)
})
// Last resort: a synchronous exit still sends SIGKILL to what is left.
process.on('exit', () => {
  for (const child of children) if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL')
})

function start(name, args, env) {
  const child = spawn(process.execPath, args, { cwd: root, env: { ...process.env, ...env }, stdio: 'inherit' })
  children.add(child)
  child.on('exit', (code, signal) => {
    children.delete(child)
    if (stopping && children.size === 0 && killTimer) clearTimeout(killTimer)
    if (!stopping) {
      console.error(`[dev:lab] ${name} stopped (${signal ?? `exit ${code}`}); stopping the rest.`)
      stop(code || 1)
    }
  })
  return child
}

async function waitForStub(child) {
  const deadline = Date.now() + 15_000
  while (Date.now() < deadline) {
    if (child.exitCode !== null) return false
    try {
      if ((await fetch(`${stubUrl}/health`, { signal: AbortSignal.timeout(1_000) })).ok) return true
    } catch { /* not listening yet */ }
    await new Promise((done) => setTimeout(done, 250))
  }
  return false
}

const stub = start('fixture backend', [resolve(root, 'scripts/e2e-backend-stub.mjs')], { E2E_BACKEND_STUB_PORT: STUB_PORT })
if (!(await waitForStub(stub))) {
  console.error(`[dev:lab] the fixture backend did not answer on ${stubUrl}/health (is port ${STUB_PORT} in use?).`)
  stop(1)
} else if (!stopping) {
  start('next dev', [resolve(root, 'node_modules/next/dist/bin/next'), 'dev', '--hostname', 'localhost', '--port', APP_PORT], {
    // Model Lab from FixtureSource (lib/model-lab/mode.ts); never on Vercel Production.
    MODEL_LAB_FIXTURES: 'true',
    VERCEL_ENV: 'development',
    // Keyless Clerk provisioning stays off: the Development keys checked above are used.
    NEXT_PUBLIC_CLERK_KEYLESS_DISABLED: 'true',
    // Everything else on the site reads the fixture backend, never a real one.
    BACKEND_BASE_URL: stubUrl,
    NEXT_PUBLIC_PLATFORM_API_ENABLED: 'false',
    CF_ACCESS_CLIENT_ID: '',
    CF_ACCESS_CLIENT_SECRET: '',
    // Its own build directory, so it never clobbers `next build` or another dev server.
    NEXT_DIST_DIR: '.next-lab',
  })
  console.log(`[dev:lab] Model Lab on fixtures: http://localhost:${APP_PORT}/lab · Ctrl+C stops both.`)
}
