import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import test from 'node:test'
import { assetMetadata } from '../lib/asset-metadata'
import { fundsOf } from '../lib/instruments/listed-funds'
import { absenceCopy } from '../lib/ticker-readings'

// Spec "Instrument type as the single source V1", accepted Snapshot
// snap-sha256-2d9f077abb6eae26dcac2415d153fe0a7f04c4755c428d8b6795cd7e3952a30a, §4.4.

const listed = (...items: { id: string; kind: string; name: string; line?: string }[]) => fundsOf({ items })

test('the registry says what is a fund, and what it is called', () => {
  const funds = listed({ id: 'TLT', kind: 'fund', name: 'iShares 20+ Year Treasury Bond ETF', line: 'ETF' }, { id: 'EWJ', kind: 'fund', name: 'iShares MSCI Japan ETF', line: 'Country fund' }, { id: 'TSM', kind: 'company', name: 'Taiwan Semiconductor' })
  assert.deepEqual([...funds].map(([ticker, { line }]) => [ticker, line]), [['TLT', 'ETF'], ['EWJ', 'Country fund']])
})

test('no name and no ticker makes a fund: neither of a company called a trust, nor of one the registry does not say', () => {
  assert.equal(listed({ id: 'NTRS', kind: 'company', name: 'Northern Trust Corporation' }, { id: 'QQQ', kind: 'unclassified', name: 'Invesco QQQ Trust' }).size, 0)
  // The guess is gone, with its list of tickers.
  assert.equal(existsSync('lib/stock-asset-kind.ts'), false)
})

test('the metadata line names the instrument', () => {
  assert.match(assetMetadata('Country fund', null, 'usd'), /^Country fund · USD$/)
  assert.match(assetMetadata('Equity', null, 'usd'), /^Stock · USD$/)
  assert.match(assetMetadata('ETF', null, 'usd'), /^ETF · USD$/)
})

test('a fund reading says it is a fund', () => {
  assert.equal(absenceCopy('is_fund'), 'Fund · not scored as a company')
})
