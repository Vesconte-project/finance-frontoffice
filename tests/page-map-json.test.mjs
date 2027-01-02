import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import test from 'node:test'
import { pageMapJson } from '../scripts/page-map.mjs'

const { DESTINATIONS } = createRequire(import.meta.url)('../.test-build/lib/page-map.js')

test('lib/page-map.json is what lib/page-map.ts generates (node scripts/page-map.mjs)', () => {
  assert.equal(readFileSync(new URL('../lib/page-map.json', import.meta.url), 'utf8'), pageMapJson(DESTINATIONS))
})
