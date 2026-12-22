import assert from 'node:assert/strict'
import { test } from 'node:test'
import { INSTRUMENT_KINDS, instrumentTabs } from '../lib/instruments/kinds'

test('every page opens on Overview, and no tab repeats inside a page', () => {
  for (const [kind, { tabs }] of Object.entries(INSTRUMENT_KINDS)) {
    if (kind === 'company') continue
    assert.equal(tabs[0].key, 'overview', kind)
    assert.equal(new Set(tabs.map((tab) => tab.key)).size, tabs.length, kind)
  }
})

test('a tab with nothing to say is left out, and the list keeps its reference', () => {
  const growth = instrumentTabs('fund', ['income'])
  assert.deepEqual(growth.map((tab) => tab.key), ['overview', 'holdings', 'exposure', 'returns', 'cost'])
  assert.equal(growth, instrumentTabs('fund', ['income']))
  assert.equal(instrumentTabs('fund'), INSTRUMENT_KINDS.fund.tabs)
})
