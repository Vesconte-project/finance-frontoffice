import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { BROWSER_MEASUREMENT, MEASUREMENT_STORAGE_KEYS, forgetMeasurement } from '../lib/measurement'

const read = (path: string) => readFileSync(path, 'utf8')

test('browser measurement is off until readers can choose', () => {
  assert.equal(BROWSER_MEASUREMENT, false)
  const tracker = read('lib/analytics.ts')
  // Nothing is built, stored or queued before the check.
  assert.match(tracker, /export function trackEvent\([^)]*\): void \{\n  if \(!BROWSER_MEASUREMENT \|\| /)
  assert.match(tracker, /if \(!BROWSER_MEASUREMENT\) \{\n    forgetMeasurement\(window\.localStorage\)\n    return\n  \}/)
  assert.match(read('app/layout.tsx'), /\{BROWSER_MEASUREMENT \? <AnalyticsProvider \/> : null\}/)
  assert.match(read('app/layout.tsx'), /\{BROWSER_MEASUREMENT \? <OptionalSessionReplay \/> : null\}/)
  assert.match(read('app/api/analytics/event/route.ts'), /if \(!BROWSER_MEASUREMENT\) return new NextResponse\(null, \{ status: 410/)
})

test('ids from earlier visits are cleared', () => {
  const kept = new Map<string, string>([...MEASUREMENT_STORAGE_KEYS.map((key) => [key, '1'] as const), ['atlas_notebook_v1', 'mine']])
  forgetMeasurement({ removeItem: (key) => { kept.delete(key) } })
  assert.deepEqual([...kept.keys()], ['atlas_notebook_v1'])
})

test('the only outside analytics code is the session recorder behind the same switch', () => {
  const files = ['app', 'components', 'hooks', 'lib'].flatMap((root) => readdirSync(root, { recursive: true, encoding: 'utf8' }).map((path) => join(root, path)))
    .filter((path) => /\.tsx?$/.test(path)).concat('instrumentation-client.ts')
  assert.deepEqual(files.filter((path) => /posthog|gtag\(|googletagmanager|@vercel\/(analytics|speed-insights)|plausible\.io/i.test(read(path))), ['components/analytics/OptionalSessionReplay.tsx'])
  assert.equal(files.filter((path) => /OptionalSessionReplay/.test(read(path)) && !path.endsWith('OptionalSessionReplay.tsx')).join(), 'app/layout.tsx')
})

test('what a reader types and who they are never become an event', () => {
  assert.doesNotMatch(read('components/search/TickerSearchCombobox.tsx'), /trackEvent\('search_query', \{\s*query:/)
  // The account button's accessible name holds the reader's email; a fixed id names it instead.
  assert.match(read('components/HeaderAccountControl.tsx'), /analyticsId="header_account_menu"/)
  assert.match(read('components/header-menu/HeaderMenuTrigger.tsx'), /data-analytics-id=\{analyticsId\}/)
})
