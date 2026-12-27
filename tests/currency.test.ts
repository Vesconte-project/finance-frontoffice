import assert from 'node:assert/strict'
import test from 'node:test'
import { currencyUnit, formatChartMoney, formatCompactMoney, formatMoney, formatQuotedPrice, formatSignedMoney, normalizeMoneyValue, priceLabel } from '../lib/currency'

const read = (label: string | null | undefined) => {
  const unit = currencyUnit(label)
  return unit && [unit.currency, unit.divisor]
}

test('a label says a currency and how many of its units make one', () => {
  for (const label of ['GBp', 'GBX', 'GBx', 'gbx']) assert.deepEqual(read(label), ['GBP', 100], label)
  for (const label of ['ZAc', 'ZAC', 'zac']) assert.deepEqual(read(label), ['ZAR', 100], label)
  for (const label of ['ILA', 'ILa', 'ila']) assert.deepEqual(read(label), ['ILS', 100], label)
  for (const label of ['KWF', 'kwf']) assert.deepEqual(read(label), ['KWD', 1000], label)
  // Pounds and pence differ only in the case of a letter. Wholly in lower case the letters say pounds.
  for (const label of ['GBP', ' GBP ', 'gbp']) assert.deepEqual(read(label), ['GBP', 1], label)
  for (const label of ['USD', 'usd', 'EUR', 'JPY', 'ZAR', 'ILS', 'KWD', 'TWD']) assert.deepEqual(read(label), [label.toUpperCase(), 1], label)
})

test('a label it does not know is no currency', () => {
  for (const label of [null, undefined, '', '  ', 'XXX', 'xxx', 'JPy', 'Usd', 'US', 'USDT', 'dollars', '$', 'constructor']) assert.equal(read(label), null, String(label))
})

test('an amount reads in whole units, and one with an unknown label as it came', () => {
  assert.deepEqual(normalizeMoneyValue(7500, 'GBp'), { value: 75, currency: 'GBP' })
  assert.deepEqual(normalizeMoneyValue(7500, 'GBP'), { value: 7500, currency: 'GBP' })
  assert.deepEqual(normalizeMoneyValue(823, 'KWF'), { value: 0.823, currency: 'KWD' })
  assert.deepEqual(normalizeMoneyValue(7500, 'JPy'), { value: 7500, currency: 'JPy' })
  for (const label of [null, undefined, '', 'XXX']) assert.deepEqual(normalizeMoneyValue(7500, label), { value: 7500, currency: '' }, String(label))

  assert.equal(formatMoney(7500, 'GBp'), '£75.00')
  assert.equal(formatMoney(45000, 'ZAc'), '450.00 ZAR')
  assert.equal(formatMoney(12500, 'ILA'), '125.00 ILS')
  assert.equal(formatMoney(823, 'KWF'), '0.823 KWD')
  assert.equal(formatMoney(7500, 'JPy'), '7500.00 JPy')
  assert.equal(formatMoney(7500, null), '7500.00')
  assert.equal(formatSignedMoney(-40, 'GBp'), '-£0.40')
  assert.equal(formatCompactMoney(5e9, null), '5B')
  assert.equal(formatCompactMoney(5e11, 'GBX'), '£5B')
  assert.equal(formatChartMoney(-3.2e9, null), '−3.2B')
})

test('the label of a price is its own; without one, only a share on an exchange that quotes in whole units has one', () => {
  for (const label of ['GBp', 'GBP', 'usd', 'JPy', 'XXX', ' KWF ']) assert.equal(priceLabel('QAP.DE', label), label)
  const read = (tickers: string[]) => tickers.map((ticker) => [null, undefined, '', ' '].map((label) => priceLabel(ticker, label))).map(([first, ...others]) => {
    for (const other of others) assert.equal(other, first)
    return first
  })
  for (const ticker of ['QAP', 'qap', 'Q', 'QAP-B', 'QAP.B', 'QAP-PL', 'QAP-WTA']) assert.deepEqual(read([ticker]), ['USD'], ticker)
  assert.deepEqual(read(['QAP.DE', 'QAP.AS', 'QAP.PA', 'QAP.LS']), ['EUR', 'EUR', 'EUR', 'EUR'])
  assert.deepEqual(read(['QAP-B.CO', 'QAP.AX', '0001.HK', '600001.SS', '000001.SZ', 'QAP.NS', 'QAP-AUTO.NS', 'Q&P.BO', '0001.T']), ['DKK', 'AUD', 'HKD', 'CNY', 'CNY', 'INR', 'INR', 'INR', 'JPY'])
  // Pence, cents, agorot and fils; a suffix that is not known; an index, a rate, a currency, a coin and a contract.
  for (const ticker of ['QAP.L', 'QAP.JO', 'QAP.TA', 'QAP.KW', 'QAP.TO', 'QAP.ZZ', 'QAP-B.L', '^QAP', '^TNX', '^QAP.AX', 'EURUSD=X', 'BTC-USD', 'USDT-USD', 'CL=F', '']) assert.deepEqual(read([ticker]), [null], ticker)
})

test('a price under a whole unit keeps the decimals of its quote; a price in the currency itself does not change', () => {
  assert.equal(formatMoney(55.34, 'GBp'), '£0.5534')
  assert.equal(formatMoney(55, 'GBp'), '£0.55')
  assert.equal(formatMoney(0.5534, 'GBP'), '£0.55')
  assert.equal(formatMoney(341.07, 'USD'), '$341.07')
  assert.equal(formatMoney(0.5534, 'USD'), '$0.55')
})

test('the price as the exchange quotes it exists only for the label of a part of a currency', () => {
  assert.equal(formatQuotedPrice(7500, 'GBp'), '7,500p')
  assert.equal(formatQuotedPrice(55.34, 'GBX'), '55.34p')
  assert.equal(formatQuotedPrice(45000, 'ZAc'), '45,000c')
  assert.equal(formatQuotedPrice(12500, 'ILA'), '12,500 agorot')
  assert.equal(formatQuotedPrice(823, 'KWF'), '823 fils')
  for (const label of ['GBP', 'USD', 'ZAR', 'JPy', 'XXX', '', null, undefined]) assert.equal(formatQuotedPrice(7500, label), null, String(label))
  assert.equal(formatQuotedPrice(null, 'GBp'), null)
})
