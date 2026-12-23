import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { createClerkClient } from '@clerk/backend'
import { clerkQaConfigurationError } from '../scripts/browser-qa-clerk.mjs'

test('missing or incomplete local QA configuration cannot trigger keyless provisioning', () => {
  for (const env of [{}, { NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: 'pk_test_fixture' }])
    assert.match(clerkQaConfigurationError(env), /keyless provisioning is disabled/)
})

test('local QA only admits an explicit Development key pair and never logs key values', () => {
  assert.equal(clerkQaConfigurationError({
    NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: 'pk_test_fixture', CLERK_SECRET_KEY: 'sk_test_fixture',
  }), null)
  for (const key of ['sk_live_synthetic_sensitive', 'invalid_synthetic_sensitive']) {
    const error = clerkQaConfigurationError({
      NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: 'pk_test_fixture', CLERK_SECRET_KEY: key,
    })
    assert.match(error, /Production credentials are not permitted/)
    assert.ok(!error.includes(key))
  }
})

test('an intentionally external QA target does not require or provision local Clerk keys', () => {
  assert.equal(clerkQaConfigurationError({ PLAYWRIGHT_BASE_URL: 'https://preview.example.test' }), null)
})

test('CI gives the pull request code no Clerk secret', () => {
  const workflow = readFileSync(new URL('../.github/workflows/frontend-qa.yml', import.meta.url), 'utf8')
  assert.doesNotMatch(workflow, /secrets\.CLERK/)
  assert.match(workflow, /CLERK_SECRET_KEY: sk_test_without_secret\n/)
})

test('without the secret, a browser Clerk already knows opens a page signed out, with no handshake', async () => {
  const keys = { publishableKey: `pk_test_${Buffer.from('fixture.clerk.accounts.dev$').toString('base64')}`, secretKey: 'sk_test_without_secret' }
  assert.equal(clerkQaConfigurationError({ NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: keys.publishableKey, CLERK_SECRET_KEY: keys.secretKey }), null)
  const clerk = createClerkClient({ ...keys, telemetry: { disabled: true } })
  const visit = (cookie) => clerk.authenticateRequest(new Request('http://localhost:3100/', { headers: { 'sec-fetch-dest': 'document', ...(cookie ? { cookie } : {}) } }), keys)
  assert.equal((await visit(null)).status, 'handshake')
  const known = await visit('__clerk_db_jwt=dvb_fixture; __client_uat=0')
  assert.equal(known.status, 'signed-out')
  assert.equal(known.headers.get('location'), null)
})
