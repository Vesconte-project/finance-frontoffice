import assert from 'node:assert/strict'
import test from 'node:test'
import { figures, fundClose, fundDividend, pausedFigures } from './listing-pages.mjs'

/*
 * A price is in the unit its exchange quotes, by the label of the listing (London in pence, GBp). What
 * the company is worth, earns or owes is in the currency of its own row. A reader sees whole units:
 * £75.00, and in the header the price as quoted, small: 7,500p.
 */

/** The last close on the Overview is grouped by thousands. */
const at = (price, move) => ({ header: price, move, card: price, overview: price.replace('7500', '7,500'), history: price })
/** The company is worth 5 billion. It sold 7, holds 6, has 2 in net cash and is expected to sell 4. */
const worth = (write) => ({ overview: write('5B'), card: write('5B'), shares: write('5B') })
const accounts = (write, assets = write('6B')) => ({ revenue: write('7B'), netCash: write('2B'), cashAndDebt: write('2B'), revenueEstimate: write('4B'), assets })
const pounds = (amount) => `£${amount}`
const dollars = (amount) => `$${amount}`
const code = (currency) => (amount) => `${amount} ${currency}`

/** No page writes a label a reader is not meant to see, nor a figure that is not a number. */
async function read(over, currency) {
  const { pages, ...found } = await figures(over, currency)
  assert.doesNotMatch(Object.values(pages).join('\n'), /GBp|GBX|ZAc|ZAC|ILA|KWF|XXX|validation_status|\bNaN\b|\bnull\b|\bundefined\b/)
  // An answer from before the rows said their unit reads the same.
  const before = await figures({ ...over, units: false }, currency)
  assert.deepEqual({ ...before, pages }, { ...found, pages })
  return found
}

test('a price quoted in pence reads in pounds on every tab, and as quoted in the header', async () => {
  const london = await read({ listing: 'GBp' })
  assert.deepEqual(london, {
    prices: at('£75.00', '+£0.75'), quoted: '7,500p', market: worth(pounds), accounts: accounts(pounds), dividend: '£0.125', currencyFact: 'GBP',
  })
  for (const listing of ['GBX', 'gbx']) assert.deepEqual(await read({ listing }), london, listing)
})

test('with the label GBP nothing is divided and no second price appears', async () => {
  assert.deepEqual(await read({ listing: 'GBP' }), {
    prices: at('£7500.00', '+£75.00'), quoted: null, market: worth(pounds), accounts: accounts(pounds), dividend: '£0.125', currencyFact: 'GBP',
  })
  const inPounds = await read({ listing: 'GBP', price: 75 })
  assert.deepEqual([inPounds.prices, inPounds.quoted], [at('£75.00', '+£0.75'), null])
})

test('Johannesburg cents, Tel Aviv agorot and Kuwaiti fils read in the whole currency', async () => {
  for (const listing of ['ZAc', 'ZAC']) {
    assert.deepEqual(await read({ listing, market: 'ZAR', accounts: 'ZAR', dividend: [120, 'ZAc'] }), {
      prices: at('75.00 ZAR', '+0.75 ZAR'), quoted: '7,500c', market: worth(code('ZAR')), accounts: accounts(code('ZAR')), dividend: 'ZAR 1.20', currencyFact: 'ZAR',
    }, listing)
  }
  assert.deepEqual(await read({ listing: 'ILA', market: 'ILS', accounts: 'ILS', dividend: [120, 'ILA'] }), {
    prices: at('75.00 ILS', '+0.75 ILS'), quoted: '7,500 agorot', market: worth(code('ILS')), accounts: accounts(code('ILS')), dividend: '₪1.20', currencyFact: 'ILS',
  })
  assert.deepEqual(await read({ listing: 'KWF', market: 'KWD', accounts: 'KWD', dividend: [12, 'KWF'] }), {
    prices: at('7.50 KWD', '+0.075 KWD'), quoted: '7,500 fils', market: worth(code('KWD')), accounts: accounts(code('KWD')), dividend: 'KWD 0.012', currencyFact: 'KWD',
  })
})

test('a London company with accounts in dollars: its price in pounds, its accounts in dollars', async () => {
  for (const [listing, prices, quoted] of [['GBp', at('£75.00', '+£0.75'), '7,500p'], ['GBP', at('£7500.00', '+£75.00'), null]]) {
    assert.deepEqual(await read({ listing, accounts: 'USD', dividend: [0.265, 'USD'] }), {
      prices, quoted, market: worth(pounds), accounts: accounts(dollars, '$6.00B'), dividend: '$0.265', currencyFact: 'GBP',
    }, listing)
  }
})

test('a label nobody knows is written as it came, and its amount is not converted', async () => {
  const found = await read({ listing: 'JPy' })
  assert.deepEqual([found.prices, found.quoted, found.currencyFact], [at('7500.00 JPy', '+75.00 JPy'), null, 'JPy'])
  assert.deepEqual([found.market, found.accounts], [worth(pounds), accounts(pounds)])
})

test('a price without a label has the sign of an exchange that quotes in whole units, never the one of the accounts', async () => {
  for (const [ticker, prices] of [
    ['QAP', at('$7500.00', '+$75.00')], ['QAP.DE', at('€7500.00', '+€75.00')],
    // London quotes in pence, and nobody knows the last one.
    ['QAP.L', at('7500.00', '+75.00')], ['QAP.ZZ', at('7500.00', '+75.00')],
  ]) {
    const found = await read({ ticker, listing: null })
    assert.deepEqual([found.prices, found.quoted, found.currencyFact], [prices, null, null], ticker)
    assert.deepEqual([found.market, found.accounts], [worth(pounds), accounts(pounds)], ticker)
  }
})

test('an amount of the company without a label has no sign, whatever its listing', async () => {
  for (const [listing, prices, quoted] of [['GBp', at('£75.00', '+£0.75'), '7,500p'], [null, at('$7500.00', '+$75.00'), null]]) {
    const bare = await read({ listing, market: null, accounts: null, dividend: [12.5, null] })
    assert.deepEqual([bare.prices, bare.quoted], [prices, quoted])
    // A reported year without a currency is not drawn.
    assert.deepEqual([bare.market, bare.accounts, bare.dividend], [worth(String), { ...accounts(String), revenue: null }, '12.50'])
  }
})

test('a dollar company reads as it always did', async () => {
  const company = { listing: 'USD', market: 'USD', accounts: 'USD', price: 341.07, dividend: [0.26, 'USD'] }
  const found = await read(company)
  assert.deepEqual(found, {
    prices: at('$341.07', '+$3.41'), quoted: null, market: worth(dollars), accounts: accounts(dollars, '$6.00B'), dividend: '$0.26', currencyFact: 'USD',
  })
  assert.deepEqual(await read({ ...company, listing: 'usd' }), found)
})

test('in another currency an amount takes the new sign only when it was converted', async () => {
  // 7,500 pence at $1.25 for a pound.
  const all = await read({ rate: 0.0125, companyRate: 1.25, closesConvert: true }, 'USD')
  assert.deepEqual([all.prices.history, all.market.overview, all.market.shares, all.accounts.netCash], ['$93.75', '$6.25B', '$6.25B', '$2.5B'])
  // The backend does not convert the earnings rows: they stay in the currency of the accounts.
  assert.equal(all.accounts.revenueEstimate, '£4B')
  const half = await read({ rate: 0.0125, companyRate: 1.25, closesConvert: false }, 'USD')
  assert.deepEqual([half.prices.history, half.market.shares], ['£75.00', '$6.25B'])
  // Pounds are the listing's own currency.
  const own = await read({ rate: 0.01, companyRate: 1, closesConvert: true }, 'GBP')
  assert.deepEqual([own.prices, own.market], [at('£75.00', '+£0.75'), worth(pounds)])
})

test('the yearly dividend of a fund is money, in the currency of its own row', async () => {
  for (const [dividend, written] of [[[12.5, 'GBp'], '£0.125'], [[1.2, 'USD'], '$1.20'], [[250, 'ZAc'], '2.50 ZAR'], [[12.5, null], '12.50']]) {
    for (const units of [true, false]) assert.equal(await fundDividend(dividend, units), written, `${dividend[1]} ${units}`)
  }
})

test('the prices of a fund are in the unit its exchange quotes, and are read in whole units', async () => {
  for (const [listing, written] of [['GBp', '£75.00'], ['GBX', '£75.00'], ['GBP', '£7,500.00'], ['ZAc', '75.00 ZAR'], ['ILA', '75.00 ILS'], ['KWF', '7.50 KWD'], ['USD', '$7,500.00']]) assert.equal(await fundClose({ listing }), written, listing)
  // Without a label, London's pence are not taken for pounds.
  assert.equal(await fundClose({ listing: null, ticker: 'QAP.L' }), '7,500.00')
})

test('a paused listing keeps its last close in whole units and names the currency', async () => {
  for (const [listing, price, note] of [
    ['GBp', '£75.00', 'Adjusted prices, in GBP.'], ['GBP', '£7500.00', 'Adjusted prices, in GBP.'], ['ILA', '75.00 ILS', 'Adjusted prices, in ILS.'],
    ['USD', '$7500.00', 'Adjusted prices, in USD.'], ['JPy', '7500.00 JPy', 'Adjusted prices, in JPy.'], [null, '$7500.00', 'Adjusted prices, in USD.'],
  ]) assert.deepEqual(await pausedFigures({ listing }), [price, note], String(listing))
  assert.deepEqual(await pausedFigures({ listing: null, ticker: 'QAP.L' }), ['7500.00', 'Adjusted prices.'])
})
