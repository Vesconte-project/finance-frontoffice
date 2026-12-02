import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import test from 'node:test'

// The Vercel Firewall record (ENG-307): docs/operations/edge-firewall.md.
type Condition = { type: string; op: string; value: string | string[]; neg?: boolean }
type Rule = {
  name: string
  active: boolean
  conditionGroup: { conditions: Condition[] }[]
  action: { mitigate: { action: string; rateLimit?: { algo: string; window: number; limit: number; keys: string[]; action: string } | null } }
}

const json = <T>(file: string): T => JSON.parse(readFileSync(file, 'utf8')) as T
const active = json<{ plan: string; rules: Rule[] }>('ops/vercel-firewall/active.json')
const limit = json<Rule>('ops/vercel-firewall/eng-307-rate-limit.json')
const conditions = limit.conditionGroup.flatMap((group) => group.conditions)

/** Whether the rule leaves `path` uncounted: some negated path condition matches it. */
function excluded(path: string): boolean {
  return conditions.some((condition) => {
    if (condition.type !== 'path' || !condition.neg) return false
    const values = Array.isArray(condition.value) ? condition.value : [condition.value]
    if (condition.op === 'pre') return values.some((value) => path.startsWith(value))
    if (condition.op === 'eq' || condition.op === 'inc') return values.includes(path)
    return false
  })
}

test('the limit fits the Hobby plan: one rate limit within three custom rules', () => {
  assert.equal(active.plan, 'hobby')
  const rules = [...active.rules.filter((rule) => rule.name !== limit.name), limit]
  assert.ok(rules.length <= 3, 'Hobby allows 3 custom rules per project')
  assert.equal(rules.filter((rule) => rule.action.mitigate.action === 'rate_limit').length, 1)
})

test('the limit counts per IP over the longest window and never denies', () => {
  const rate = limit.action.mitigate.rateLimit
  assert.ok(rate)
  assert.equal(limit.action.mitigate.action, 'rate_limit')
  assert.deepEqual(rate.keys, ['ip'], 'a real Chrome JA4 is shared by most Chrome users')
  assert.equal(rate.algo, 'fixed_window')
  assert.ok(rate.window >= 300 && rate.window <= 600, 'humans burst for minutes; Hobby caps the window at 600 s')
  // Measured human peak without the excluded paths: about 250 per 10 minutes.
  assert.ok(rate.limit >= 375, 'keep at least 1.5x headroom over the measured human peak')
  assert.ok(['log', 'challenge'].includes(rate.action), 'a false positive must cost a person a check, not access')
})

test('callers that must never be limited stay outside the rule', () => {
  // Each exclusion must still match a real route, so a rename cannot silently start counting it.
  for (const [path, file] of [
    ['/api/webhooks/stripe', 'app/api/webhooks/stripe/route.ts'],
    ['/api/analytics/event', 'app/api/analytics/event/route.ts'],
    ['/robots.txt', 'app/robots.ts'],
    ['/sitemap.xml', 'app/sitemap.ts'],
    ['/favicon.ico', 'app/favicon.ico'],
    ['/icon.svg', 'app/icon.svg'],
    ['/apple-icon.png', 'app/apple-icon.png'],
  ] as const) {
    assert.ok(existsSync(file), `${file} moved: update ops/vercel-firewall/eng-307-rate-limit.json`)
    assert.ok(excluded(path), `${path} must not count`)
  }
  assert.ok(excluded('/_next/static/chunks/app.js'))
  // The run page polls every 2 s while a run is open (components/model-lab/RunProgress.tsx).
  assert.match(readFileSync('components/model-lab/RunProgress.tsx', 'utf8'), /labFetch<Run>\(`runs\/\$\{id\}`\)/)
  assert.ok(existsSync('app/api/model-lab/[...parts]/route.ts'))
  assert.ok(excluded('/api/model-lab/runs/run_1'))
})

test('pages and data routes a scraper uses are counted', () => {
  for (const path of ['/', '/stocks/AAPL', '/stocks/AAPL/events', '/calendar', '/markets', '/api/stocks/AAPL/history', '/api/atlas', '/api/model-lab/theses'])
    assert.ok(!excluded(path), `${path} must count`)
})
