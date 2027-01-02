import test from 'node:test'
import assert from 'node:assert/strict'
import nextConfig from '../next.config'
import { contentPolicy } from '../lib/content-policy'

async function rule() {
  const rules = await nextConfig.headers!()
  assert.equal(rules.length, 1)
  return rules[0]
}

test('every page carries the one site policy, whatever is open to its reader', async () => {
  assert.deepEqual((await rule()).headers, [{ key: 'Content-Security-Policy', value: contentPolicy() }])
  assert.equal(contentPolicy(), "frame-ancestors 'self'; object-src 'none'; base-uri 'self'; frame-src 'self' https://challenges.cloudflare.com https://*.protect.clerk.com")
})

test('a deployment with an address for the chat’s frame takes frames from there, and from nowhere else', () => {
  process.env.ASSISTANT_FRAME_ORIGIN = 'https://ai.site.example'
  try {
    assert.equal(contentPolicy(), "frame-ancestors 'self'; object-src 'none'; base-uri 'self'; frame-src 'self' https://ai.site.example https://challenges.cloudflare.com https://*.protect.clerk.com")
  } finally {
    delete process.env.ASSISTANT_FRAME_ORIGIN
  }
})

test('the policy covers every address except the page that ends the chat’s login, which sends its own', async () => {
  // The same match as Next: the whole path, in any case. The browser tests check the answers themselves.
  const covered = new RegExp(`^${(await rule()).source}$`, 'i')
  for (const path of ['/', '/faq', '/stocks/AAPL/valuation', '/sign-in/factor-one', '/account', '/hero.html', '/assistant-frame', '/assistant-connect/x', '/assistant-connects', '/x/assistant-connect'])
    assert.match(path, covered)
  assert.doesNotMatch('/assistant-connect', covered)
})
