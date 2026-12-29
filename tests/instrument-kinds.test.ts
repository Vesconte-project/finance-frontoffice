import assert from 'node:assert/strict'
import { test } from 'node:test'
import { instrumentHref, type PageKind } from '../lib/instruments/href'
import { INSTRUMENT_KINDS } from '../lib/instruments/kinds'
import { tabsOf, type InstrumentContent } from '../lib/instruments/page'
import { tabHref, tabKeyFromPath, tabsInRow } from '../lib/research-tabs'
import { surfaceOf } from '../lib/surfaces'

test('every page opens on Overview, and no tab repeats inside a page', () => {
  for (const [kind, { tabs }] of Object.entries(INSTRUMENT_KINDS)) {
    if (kind === 'company') continue
    assert.equal(tabs[0].key, 'overview', kind)
    assert.equal(new Set(tabs.map((tab) => tab.key)).size, tabs.length, kind)
  }
})

test('a page shows the tabs it draws, in its kind\'s order, the first at its own address', () => {
  const page = (kind: PageKind, drawn: readonly string[]): InstrumentContent => ({ identity: { kind, name: 'Qa', code: null, line: 'Qa', value: null, change: null }, tabs: Object.fromEntries(drawn.map((tab) => [tab, () => null])) })
  const keys = (content: InstrumentContent) => tabsOf(content).map((tab) => tab.key)
  assert.deepEqual(keys(page('fund', ['income', 'overview', 'holdings'])), ['overview', 'holdings', 'income'])
  assert.deepEqual(keys(page('commodity', ['supply-demand', 'not-a-tab'])), ['supply-demand'])
  const gold = tabsOf(page('commodity', ['supply-demand', 'companies']))
  assert.equal(tabHref(gold, '/commodities/gold', 'supply-demand'), '/commodities/gold')
  assert.equal(tabKeyFromPath(gold, '/commodities/gold', '/commodities/gold'), 'supply-demand')
  assert.equal(tabKeyFromPath(gold, '/commodities/gold', '/commodities/gold/companies'), 'companies')
  // A ticker typed in small letters is on the same tab.
  assert.equal(tabKeyFromPath(INSTRUMENT_KINDS.fund.tabs, '/stocks/QAF', '/stocks/qaf/holdings'), 'holdings')
})

test('one function writes every address', () => {
  assert.equal(instrumentHref('currency', 'euro'), '/currencies/euro')
  assert.equal(instrumentHref('currency', 'euro', 'rates'), '/currencies/euro/rates')
  assert.equal(instrumentHref('currency', 'euro', 'overview'), '/currencies/euro')
  assert.equal(instrumentHref('currency', 'euro', 'nothing'), '/currencies/euro')
  assert.equal(instrumentHref('fund', 'qaf', 'holdings'), '/stocks/QAF/holdings')
  const places = Object.entries(INSTRUMENT_KINDS).filter(([kind]) => kind !== 'company')
  for (const [kind, { basePath, tabs }] of places) for (const { key } of tabs) assert.equal(surfaceOf(instrumentHref(kind as PageKind, 'x', key)), 'public', `${basePath} ${key}`)
})

test('a tab that may have nothing joins the end of the row, and none that is there moves or goes', () => {
  const items = ['overview', 'holdings', 'exposure', 'income'].map((key) => ({ key, label: key }))
  const row = (said: Record<string, boolean>, here = 'overview') => tabsInRow(items, (key) => (key === 'overview' || key === 'holdings' ? true : said[key]), here).map(({ key }) => key)
  assert.deepEqual(row({}), ['overview', 'holdings'])
  // Income came first: it waits, or Exposure would push it aside.
  assert.deepEqual(row({ income: true }), ['overview', 'holdings'])
  assert.deepEqual(row({ income: true, exposure: true }), ['overview', 'holdings', 'exposure', 'income'])
  assert.deepEqual(row({ income: true, exposure: false }), ['overview', 'holdings', 'income'])
  assert.deepEqual(row({ income: false }), ['overview', 'holdings'])
  // The tab the reader is on is there from the start.
  assert.deepEqual(row({}, 'income'), ['overview', 'holdings', 'income'])
  assert.deepEqual(row({}, 'exposure'), ['overview', 'holdings', 'exposure'])
})
