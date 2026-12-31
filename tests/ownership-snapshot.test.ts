import assert from 'node:assert/strict'
import test from 'node:test'
import { parseOwnershipSnapshot } from '../lib/ownership-snapshot'

const now = Date.parse('2026-11-04T12:00:00Z')
const doc = { symbol: 'QAS', source: 'yahoo_finance', sourceName: 'Yahoo Finance', unit: 'fraction', providerAsOf: null,
  observedAt: '2026-11-04T11:00:00Z', institutionsFraction: .9, insidersFraction: .2 }

test('ownership keeps independent reported fractions, valid zero and missing values', () => {
  assert.deepEqual(parseOwnershipSnapshot(doc, 'QAS', now), {
    observedAt: doc.observedAt, sourceName: 'Yahoo Finance', institutionsFraction: .9, insidersFraction: .2,
  })
  const partial = parseOwnershipSnapshot({ ...doc, institutionsFraction: null, insidersFraction: 0 }, 'QAS', now)
  assert.equal(partial?.institutionsFraction, null)
  assert.equal(partial?.insidersFraction, 0)
})

test('ownership names any source that the backend names, and refuses one without a name', () => {
  const sec = { source: 'sec_edgar', sourceName: 'US Securities and Exchange Commission (SEC)' }
  const today = parseOwnershipSnapshot(doc, 'QAS', now)
  assert.deepEqual(parseOwnershipSnapshot({ ...doc, ...sec }, 'QAS', now), { ...today, sourceName: sec.sourceName })
  // The backend could not read its register: the figures stay, and the page says that the name is missing.
  assert.deepEqual(parseOwnershipSnapshot({ ...doc, sourceName: null }, 'QAS', now), { ...today, sourceName: 'Source name not available now' })
  for (const bad of [{ sourceName: undefined }, { ...sec, sourceName: undefined }, { ...sec, sourceName: ' ' }, { ...sec, sourceName: 7 }, { ...sec, source: null }, { ...sec, source: '' }]) {
    assert.equal(parseOwnershipSnapshot({ ...doc, ...bad }, 'QAS', now), null)
  }
})

test('ownership rejects stale/future/naive/untrusted snapshots without older-field fallback', () => {
  for (const bad of [null, [], { ...doc, symbol: 'OTHER' }, { ...doc, sourceName: undefined },
    { ...doc, unit: 'percent' }, { ...doc, providerAsOf: '2026-11-04' },
    { ...doc, observedAt: '2026-11-04T11:00:00' }, { ...doc, observedAt: 'bad' },
    { ...doc, observedAt: '2026-11-05T11:00:00Z' }, { ...doc, observedAt: '2026-10-20T11:00:00Z' }]) {
    assert.equal(parseOwnershipSnapshot(bad, 'QAS', now), null)
  }
  assert.ok(parseOwnershipSnapshot({ ...doc, observedAt: '2026-10-21T11:00:00Z' }, 'QAS', now))
})

test('ownership never coerces percent strings, clamps excess or adds a remainder', () => {
  for (const value of [true, '0.5', -1, 1.01, Infinity, NaN, {}]) {
    const out = parseOwnershipSnapshot({ ...doc, institutionsFraction: value }, 'QAS', now)
    assert.equal(out?.institutionsFraction, null)
    assert.equal(out?.insidersFraction, .2)
    assert.equal(Object.keys(out!).length, 4)
  }
})
