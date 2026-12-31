import assert from 'node:assert/strict'
import test from 'node:test'
import { ready } from '../lib/instruments/answer'
import { AnswerError } from '../lib/instruments/contract'
import { NO_FIGURES_HERE, NOT_YET } from '../lib/instruments/country-figures'
import { headlineOf } from '../lib/instruments/headline'
import { anewWords, averagePriceMeta, averagePriceNote, averageWords, commercialMeta, commercialNote, fallWords, loanColumns, loanTypesNote, ratesNote, restOf } from '../lib/instruments/property'
import { readAveragePrice, readCommercialPrices, readHomePrices, readHomesAndIncomes, readLoanRates, readLoansAgreed, readLoanTypes } from '../lib/instruments/property-reader'
import { averagePrice, commercialPrices, homePrices, homesAndIncomes, loanRates, loansAgreed, loanTypes } from '../lib/instruments/property-source'
// The answers of the stub backend.
const { instrumentPropertyFixture } = require('../../e2e/fixtures/instrument-property.mjs') as { instrumentPropertyFixture: (path: string, query: URLSearchParams) => { status: number; body: unknown } } // eslint-disable-line @typescript-eslint/no-require-imports -- the tests compile to CommonJS

/* Property in a country: how each answer is read, what is said of it, and that no figure is ours. */

type Json = any // eslint-disable-line @typescript-eslint/no-explicit-any -- answers with whatever one test changes in them
type Change = (body: Json) => void
const reads = <T,>(line: string, read: (payload: unknown, id: string) => T | null) => (slug: string, change: Change = () => {}): T | null => {
  const id = `country:${slug}`, body = structuredClone(instrumentPropertyFixture(`/v1/instruments/${id}/study`, new URLSearchParams({ line })).body)
  change(body)
  return read(body, id)
}
const prices = reads('house_price_index_real', readHomePrices), rates = reads('new_home_loan_rate', readLoanRates), incomes = reads('price_to_income', readHomesAndIncomes), loans = reads('new_home_loans', readLoansAgreed), types = reads('new_home_loans_variable', readLoanTypes), commercial = reads('commercial_property_prices', readCommercialPrices)
const average = reads('average_home_price', readAveragePrice)
const refused = (read: (change: Change) => unknown, changes: readonly Change[]) => changes.forEach((change, at) => assert.throws(() => read(change), AnswerError, `change ${at}`))

test('house prices are drawn as the change since each range began, with the change that was sent', () => {
  const { view, counts, sources } = prices('qa-homes', (body) => { body.ranges.at(-2).changes[0].value = 77.7 })!
  assert.deepEqual(view.ranges.map(({ key }) => key), ['5Y', '10Y', '20Y', 'All'])
  assert.deepEqual(view.series.map(({ label }) => label), ['After inflation', 'Before inflation'])
  const twenty = view.ranges[2]
  assert.deepEqual([twenty.from, twenty.changes[0].value, twenty.changes[0].period, twenty.changes[0].tone], ['2006-Q2', 77.7, 'in 20 years', 'neutral'])
  assert.deepEqual(twenty.series!.map(({ points }) => [points[0].date, points[0].value]), [['2006-Q2', 0], ['2006-Q2', 0]])
  assert.equal(view.ranges[3].changes[0].period, 'since Q1 1988')
  assert.equal(counts, null)
  assert.deepEqual(sources[0].ours, ['changes', 'largest fall'])
  assert.deepEqual(prices('qa-homes-few')!.view.ranges.map(({ key }) => key), ['5Y', '10Y', 'All'], 'a shorter line has no range of 20 years')
})

test('a line that the backend measures no change of over a range is not drawn in it, and an index without any is drawn as it is', () => {
  const nominal = prices('qa-homes', (body) => { body.ranges.at(-1).changes.pop() })!
  assert.deepEqual(nominal.view.ranges[3].series![1].points, [])
  assert.ok(nominal.view.ranges[2].series![1].points.length > 0)
  const anew = prices('qa-homes', (body) => { body.series[0].breaks = ['2026-01-01']; body.falls = null; for (const range of body.ranges) range.changes = [] })!
  assert.deepEqual([anew.view.unit.kind, anew.counts, anew.falls, anew.view.series[0].breaks], ['index', 'Index, 2010 = 100', null, ['2026-Q1']])
  const hole = prices('qa-homes', (body) => { body.series[0].holes = [{ from: '2010-01-01', to: '2010-07-01' }] })!
  assert.deepEqual(hole.view.gaps!.map(({ from, to, series }) => [from, to, series]), [['2010-Q2', '2010-Q2', 'country:qa-homes']])
})

test('the largest fall says its quarters, and one that is not made up never says today', () => {
  const said = (falls: NonNullable<ReturnType<typeof prices>>['falls']) => { const { before, size = '', after = '' } = fallWords(falls!); return before + size + after }
  assert.equal(said(prices('qa-homes')!.falls), 'Largest fall after inflation since 1988: 34%, Q1 2000 to Q2 2012. Back at its earlier level in Q3 2018.')
  assert.equal(said(prices('qa-homes-few')!.falls), 'Largest fall after inflation since 2009: 37%, Q1 2009 to Q3 2016. Not back at its earlier level by Q2 2026. The figures begin at that high.')
  assert.equal(said(prices('qa-homes', (body) => { body.falls = [] })!.falls), 'No fall after inflation since 1988.')
})

test('loan rates change by points, and each line stops where it has no month', () => {
  const { series, ranges, gaps } = rates('qa-homes')!
  assert.deepEqual(series.map(({ label }) => label), ['New loans', 'All loans', 'New loans, euro area'])
  assert.ok(ranges.every(({ changes }) => changes.length === 3 && changes.every(({ unit, decimals }) => unit === 'points' && decimals === 2)))
  assert.deepEqual(gaps.map(({ from, to, series: of }) => [from, to, of]), [['2020-05', '2020-05', 'home_loan_rate']])
  const more = rates('qa-homes', (body) => { body.series.push({ ...body.series[1], key: 'another' }); for (const range of body.ranges) range.changes.push({ ...range.changes[1], series: 'another' }) })!
  assert.deepEqual([more.series.length, ...more.ranges.map(({ changes }) => changes.length)], [3, 3, 3, 3], 'a line without words here is left out, with its changes')
})

test('the types of loans are two parts that make a whole, by the month of the country’s own figure', () => {
  const { series, ranges, gaps, month, rest, sources } = types('qa-homes')!
  assert.deepEqual(series.map(({ key, label }) => [key, label]), [['country:qa-homes', 'Qa Homes'], ['euro_area', 'Euro area']])
  assert.deepEqual([month, rest, restOf(12.3456), restOf(0), restOf(100), restOf(12.25)], ['2026-10', 87.7, 87.7, 100, 0, 87.7])
  assert.ok(ranges.length === 3 && ranges.every(({ changes }) => changes.length === 2 && changes.every(({ unit, decimals }) => unit === 'points' && decimals === 1)))
  assert.deepEqual(gaps, [])
  assert.deepEqual(sources.map(({ figures, ours }) => [figures, ours]), [[['variable or fixed up to 1 year', 'euro area', 'changes', 'fixed for more than 1 year at first'], ['changes', 'fixed for more than 1 year at first']]])
  assert.deepEqual(types('qa-homes', (body) => { body.series.pop() })!.series.length, 1)
})

test('a country whose months are kept back is beside the euro area in its own newest month, with a gap where it has none', () => {
  const { series, ranges, gaps, month, rest } = types('denmark')!, now = headlineOf({ headline: 'level', series, range: ranges.at(-1), unit: { kind: 'percent' } })!
  assert.deepEqual([month, now.date, now.rows.map(({ label, otherDate }) => [label, otherDate])], ['2026-07', '2026-07', [['Qa Behind Homes', null], ['Euro area', null]]])
  assert.equal(rest, restOf(series[0].points.at(-1)!.value))
  assert.deepEqual(gaps.filter(({ from }) => from >= '2024').map(({ from, to, series: of }) => [from, to, of]), [['2024-02', '2024-12'], ['2025-02', '2025-05'], ['2025-07', '2025-12'], ['2026-02', '2026-05']].map((months) => [...months, 'country:denmark']))
  // Were the two ever of two months, each would have its own.
  const apart = headlineOf({ headline: 'level', series: [series[0], types('qa-homes')!.series[1]], unit: { kind: 'percent' } })!
  assert.deepEqual([apart.date, apart.rows.map(({ otherDate }) => otherDate)], [null, ['2026-07', '2026-10']])
})

test('one month alone of the types of loans is said without a line, and is no failure', () => {
  const one = types('qa-homes-one')!
  assert.deepEqual([one.name, one.month, one.share, one.rest, one.series, one.ranges, one.gaps], ['Qa One Month Homes', '2026-10', 12.3456, 87.7, [], [], []])
  assert.deepEqual(one.sources.map(({ figures }) => figures), [['variable or fixed up to 1 year', 'fixed for more than 1 year at first']])
  refused((change) => types('qa-homes-one', change), [(body) => { body.value = null }, (body) => { body.value.says = 'another' }, (body) => { body.value.value = 101 }, (body) => { body.value.date = 'soon' }])
})

test('the note says what the share is of, and only four countries count loans in their own money', () => {
  const said = (id: string, lines = 2) => loanTypesNote({ id: `country:${id}`, series: types('qa-homes')!.series.slice(0, lines) })
  assert.equal(said('portugal'), 'Share of the amount of new home loans in euros, renegotiated ones included. A rate fixed at first can turn variable later.')
  assert.doesNotMatch(said('portugal', 1), /euro area/)
  for (const slug of ['czechia', 'denmark', 'poland', 'sweden']) assert.match(said(slug), /in euros and in the country’s own money, renegotiated ones included.*The euro area counts loans in euros only\./)
})

test('prices over incomes are said against their own average, on the side they stand', () => {
  const said = (value: number) => { const { size = '', rest } = averageWords(incomes('qa-homes', (body) => { body.measures[0].points.at(-1).value = value })!); return size + rest }
  assert.equal(said(36.97), '37% above its average since 2000, in 2025')
  assert.equal(said(-4.56), '5% below its average since 2000, in 2025')
  assert.equal(said(0.3), 'At its average since 2000, in 2025')
})

test('loans agreed are the sums that were sent, and a quarter without its months is empty and never zero', () => {
  const came = loans('qa-homes')!, columns = loanColumns(came)
  assert.deepEqual(came.unit, { kind: 'money-compact', currency: 'EUR' })
  assert.equal(columns[0].label, 'Q1 2003')
  assert.deepEqual(columns.filter(({ values }) => values[0] === null).map(({ label, missing }) => [label, missing]), [['Q1 2015', 'Not all months published']])
  assert.equal(columns.at(-1)!.label, 'Q3 2026')
})

test('a new way of counting inside the house prices is said, with the ranges that it takes away', () => {
  // As sent: a range over it has no change of that line, and the falls are not given.
  const over = (at: number, date: string): Change => (body) => { body.series[at].breaks = [date]; if (at === 0) body.falls = null; for (const range of body.ranges) if (range.from < date) range.changes = range.changes.filter(({ series }: Json) => at === 1 ? series !== 'house_price_index' : false) }
  const own = prices('qa-homes', over(0, '2015-01-01'))!
  assert.deepEqual([own.view.ranges.map(({ key }) => key), own.falls], [['5Y', '10Y'], null])
  assert.equal(anewWords(own), 'After inflation: counted in another way since Q1 2015, so longer ranges are left out.')
  assert.deepEqual(own.sources[0].ours, ['changes'], 'a fall that is not given is not credited')
  // One after the last figure took nothing away.
  assert.equal(anewWords(prices('qa-homes', (body) => { over(0, '2015-01-01')(body); body.series[0].breaks.push('2026-07-01') })!), anewWords(own))
  const nominal = prices('qa-homes', over(1, '2015-01-01'))!
  assert.deepEqual(nominal.view.ranges.map(({ key, series }) => [key, series![1].points.length > 0]), [['5Y', true], ['10Y', true], ['20Y', false], ['All', false]])
  assert.equal(anewWords(nominal), 'Before inflation: counted in another way since Q1 2015, so longer ranges leave it out.')
  // The chart itself says it where the index is drawn over it, and there is nothing to say where nothing is lost.
  assert.equal(anewWords(prices('qa-homes', (body) => { over(0, '2026-04-01')(body); for (const range of body.ranges) range.changes = [] })!), null)
  assert.equal(anewWords(prices('qa-homes', (body) => { body.series[0].breaks = ['2026-07-01'] })!), null)
  assert.equal(anewWords(prices('qa-homes')!), null)
})

test('a fall below one percent keeps its decimal', () => {
  const size = (change: number) => fallWords(prices('qa-homes', (body) => { body.falls[0].change = change })!.falls!).size
  assert.deepEqual([-34.4, -1.2, -0.62, -0.02].map(size), ['34%', '1%', '0.6%', 'less than 0.1%'])
})

test('the euro area is spoken of only where its line is', () => {
  assert.equal(ratesNote(rates('qa-homes')!), 'New loans include renegotiated ones. The euro area is of the countries that were in it each month.')
  assert.equal(ratesNote(rates('qa-homes', (body) => { body.series.pop() })!), 'New loans include renegotiated ones.')
  // A country that counts in another way says its own, and never that renegotiated loans are in it.
  const own = rates('qa-homes-asked')!
  assert.deepEqual([own.withCommissions, own.series.map(({ label }) => label), ratesNote(own)], [true, ['New loans'], 'Recurring commissions included, set-up fees not. Only loans whose rate was agreed for the first time.'])
  assert.throws(() => rates('qa-homes-asked', (body) => { body.basis = 'another' }), AnswerError)
})

test('prices over incomes counted in two ways are drawn without the average that they do not have', () => {
  const recounted: Change = (body) => { body.series[0].breaks = ['2015-01-01']; body.measures = []; body.sources[0].figures = ['price_to_income']; body.sources[0].ours = [] }
  const came = incomes('qa-homes', recounted)!
  assert.deepEqual([came.compared, came.breaks, came.points.length, came.points[25]], [false, ['2015'], 26, { date: '2025', value: 136.97 }])
  assert.deepEqual(came.sources.map(({ figures, ours }) => [figures, ours]), [[['prices over incomes'], []]])
  assert.equal(incomes('qa-homes')!.compared, true)
  // Without a new way of counting the comparison is there, or the answer is of another shape; so is one whose break is not inside.
  refused((change) => incomes('qa-homes', change), [(body) => { body.measures = [] }, (body) => { recounted(body); body.series[0].breaks = ['2026-01-01'] }])
})

test('each quarter without a sum says why, and no recent quarter is a state and not a failure', () => {
  const missing = (change: Change) => { const came = loans('qa-homes', change)!; return loanColumns(came).filter(({ values }) => values[0] === null).map(({ label, missing: why }) => [label, why]) }
  const without = (body: Json, ...dates: string[]) => { body.measures[0].points = body.measures[0].points.filter(({ date }: Json) => !dates.includes(date)) }
  assert.deepEqual(missing((body) => { body.series[0].breaks = ['2020-05-01']; body.measures[0].breaks = ['2020-04-01']; without(body, '2020-04-01') }), [['Q1 2015', 'Not all months published'], ['Q2 2020', 'Counted in another way']])
  // The newest one that is over is there too, and one without any month was not published.
  assert.deepEqual(missing((body) => { body.series[0].breaks = ['2026-08-01']; without(body, '2026-07-01') }).at(-1), ['Q3 2026', 'Counted in another way'])
  assert.deepEqual(missing((body) => { body.series[0].points = body.series[0].points.filter(({ date }: Json) => !['2018-01-01', '2018-02-01', '2018-03-01'].includes(date)); without(body, '2018-01-01') }).at(-1), ['Q1 2018', 'Not published'])
  // The line stands apart from the first quarter that is all of the new way.
  const apart = loanColumns(loans('qa-homes', (body) => { body.series[0].breaks = ['2020-05-01']; body.measures[0].breaks = ['2020-04-01']; without(body, '2020-04-01') })!).filter((one) => one.apart)
  assert.deepEqual(apart.map(({ label }) => label), ['Q3 2020'])
  assert.deepEqual(loans('qa-homes', (body) => { body.measures = [] })!.quarters, [])
})

test('the average price says which homes, how they were priced, per what and by which step, in the money that was sent', () => {
  const sold = average('qa-homes')!, now = headlineOf({ headline: 'level', series: sold.series, range: sold.ranges[1], unit: sold.unit })!
  assert.deepEqual([averagePriceMeta(sold), averagePriceNote(sold)], ['Prices paid per home, average of each month', 'Existing homes, no new ones, in the whole country, at the prices paid. Before inflation. The average also moves with which homes are sold.'])
  assert.deepEqual([now.date, now.rows.map(({ label, level }) => [label, level])], ['2026-10', [['Existing homes', '€508,000']]])
  assert.deepEqual([sold.ranges.map(({ key }) => key), sold.gaps.map(({ from, to }) => [from, to])], [['5Y', '10Y', 'All'], [['2026-09', '2026-09']]])
  const valued = average('qa-homes-few')!
  assert.deepEqual([averagePriceMeta(valued), averagePriceNote(valued)], ['Appraised values per m², average of each quarter', 'New and existing homes at open-market prices, in the whole country, at the values given by appraisers, not the prices paid. Before inflation. The average also moves with which homes are appraised.'])
  const flats = average('qa-homes-few', (body) => { body.unit.currency = 'PLN'; body.homePrice = { homes: 'flats', price: 'sold' }; body.every = 'year'; body.series[0].points = body.series[0].points.filter(({ date }: Json) => date.endsWith('-01-01')); body.ranges = [] })!
  assert.deepEqual([averagePriceMeta(flats), averagePriceNote(flats).split('.')[0], flats.unit, flats.series[0].points.at(-1)!.date], ['Prices paid per m², average of each year', 'Flats, new and existing, no houses, in the whole country, at the prices paid', { kind: 'money', currency: 'PLN', decimals: 0 }, '2026'])
  assert.equal(average('qa-homes-none'), null)
  refused((change) => average('qa-homes', change), [(body) => { delete body.homePrice }, (body) => { body.homePrice.homes = 'capital' }, (body) => { body.homePrice.price = 'asked' }, (body) => { body.unit.per = 'room' }, (body) => { body.unit.kind = 'index' }, (body) => { delete body.unit.currency }, (body) => { body.every = 'half_year' }, (body) => { body.basis = 'after_inflation' }, (body) => { body.series[0].key = 'house_price_index' }])
})

test('an average price that began to be counted in another way has no change over it', () => {
  const came = average('qa-homes-few', (body) => { body.series[0].breaks = ['2006-01-01']; body.ranges.at(-1).changes = [] })!
  assert.deepEqual([came.series[0].breaks, came.ranges.at(-1)!.changes], [['2006-Q1'], []])
})

test('the rates of loans in a money of the country say so, also where nobody has the rate of all loans', () => {
  const { series } = rates('qa-homes')!, alone = rates('denmark', (body) => { body.series.splice(1, 1); for (const range of body.ranges) range.changes.splice(1, 1); body.sources[0].figures.splice(1, 1) })!
  assert.deepEqual([alone.series.map(({ label }) => label), alone.sources[0].figures], [['New loans', 'New loans, euro area'], ['new loans', 'euro area', 'changes']])
  assert.equal(ratesNote(alone), 'New loans include renegotiated ones. They are in the country’s own money, and those of the euro area in euros. The euro area is of the countries that were in it each month.')
  assert.equal(ratesNote({ id: 'country:sweden', series: series.slice(0, 1) }), 'New loans include renegotiated ones. They are in the country’s own money.')
})

test('commercial property and homes begin at one point, end where both do, and change as was sent', () => {
  const came = commercial('qa-homes', (body) => { body.sameStart.at(-1).changes[1].value = 77.7 })!, all = came.ranges.at(-1)!
  assert.deepEqual(came.ranges.map(({ key }) => key), ['5Y', '10Y', 'All'])
  assert.deepEqual(came.series.map(({ label }) => label), ['Commercial property', 'Homes'])
  assert.deepEqual(all.series!.map(({ points }) => [points[0], points.at(-1)!.date]), [[{ date: '2009', value: 0 }, '2024'], [{ date: '2009', value: 0 }, '2024']])
  assert.deepEqual(all.changes.map(({ value, unit, period, tone }) => [value, unit, period, tone]), [[34.0909, 'percent', 'since 2009', 'neutral'], [77.7, 'percent', 'since 2009', 'neutral']])
  assert.deepEqual([commercialMeta(came), commercialNote(came)], ['Prices before inflation, to 2024', 'All commercial property in the country, in one figure. 2024 is the last year that homes have too.'])
  assert.deepEqual(came.sources.map(({ figures, ours }) => [figures, ours]), [[['commercial property', 'averages of homes', 'changes'], ['changes', 'averages of homes']]])
})

test('homes that the backend does not compare are not drawn, and what is counted is named', () => {
  const few = commercial('qa-homes-few')!
  assert.deepEqual([few.series.map(({ label }) => label), few.ranges.map(({ key }) => key), commercialMeta(few)], [['Offices'], ['5Y', '10Y', 'All'], 'Prices before inflation, to Oct 2026'])
  assert.equal(commercialNote(few), 'Offices alone, without shops or industry.')
  // The source's own words on Poland: "Nationwide properties with a value above 5 million euros."
  assert.equal(commercialNote({ ...few, id: 'country:poland' }), 'Offices alone, without shops or industry. Only those worth more than €5 million.')
  for (const change of [(body: Json) => { delete body.sameStart }, (body: Json) => { body.sameStart = [] }]) {
    const alone = commercial('qa-homes', change)!
    assert.deepEqual([alone.series.length, alone.to, alone.ranges.at(-1)!.changes.length, alone.sources[0].figures], [1, '2025', 1, ['commercial property', 'changes']])
  }
})

test('commercial property counted in another way has only the ranges since, and its index where there is none', () => {
  const some = commercial('qa-homes', (body) => { body.series[0].breaks = ['2012-01-01']; body.sameStart.pop(); body.ranges.at(-1).changes = [] })!
  assert.deepEqual(some.ranges.map(({ key }) => key), ['5Y', '10Y'])
  assert.match(commercialNote(some), /Commercial property: counted in another way since 2012, so longer ranges are left out\.$/)
  const none = commercial('qa-homes-few', (body) => { body.series[0].breaks = ['2026-05-01']; for (const range of body.ranges) range.changes = [] })!
  assert.deepEqual([none.unit.kind, none.ranges, none.series[0].breaks, commercialMeta(none)], ['index', [], ['2026-05'], 'Prices before inflation. Index, 2015 = 100, to Oct 2026'])
})

test('homes that begin to be counted in another way inside a year stop their line in that year', () => {
  // As sent: the year has no figure of them, and it is no hole.
  const came = commercial('qa-homes', (body) => { const homes = body.series[1]; homes.breaks = ['2012-04-01', '2012-10-01']; homes.points = homes.points.filter(({ date }: Json) => date !== '2012-01-01'); body.sameStart.pop() })!
  assert.deepEqual([came.series[1].breaks, came.ranges.map(({ key }) => key)], [['2012'], ['5Y', '10Y']])
  assert.match(commercialNote(came), /Homes: counted in another way since 2012, so longer ranges are left out\.$/)
})

test('half-years are read by the first day of each', () => {
  const came = commercial('qa-homes-few', (body) => { body.every = 'half_year'; body.series[0].holes = [{ from: '2010-01-01', to: '2011-01-01' }]; body.series[0].points = body.series[0].points.filter(({ date }: Json) => /-0[17]-01$/.test(date)); body.ranges = [{ key: 'All', from: '1999-01-01', changes: [{ series: 'country:qa-homes-few', value: 1, unit: 'percent', from: '1999-01-01', to: '2026-07-01', basis: null }] }] })!
  assert.deepEqual([came.last, came.gaps.map(({ from, to }) => [from, to]), came.ranges[0].changes[0].period], ['2026-S2', [['2010-S2', '2010-S2']], 'since H1 1999'])
  assert.throws(() => commercial('qa-homes-few', (body) => { body.every = 'half_year' }), AnswerError, 'a month is no half-year')
})

test('a country that none of the sources has a line for has none, and an answer of another shape is refused', () => {
  for (const read of [rates, incomes, loans, types]) assert.equal(read('qa-homes-few'), null)
  assert.equal(prices('qa-homes-none'), null)
  assert.equal(NO_FIGURES_HERE, 'None of the sources used here has this for the country.')
  refused((change) => prices('qa-homes', change), [(body) => { body.line = 'house_price_index' }, (body) => { body.basis = 'current_prices' }, (body) => { body.unit.kind = 'percent' }, (body) => { body.series.reverse() }, (body) => { body.falls[0].change = 4 }, (body) => { body.missing = 'late' }, (body) => { body.every = 'month' }, (body) => { body.ranges = [] }])
  refused((change) => rates('qa-homes', change), [(body) => { body.ranges[2].changes[0].unit = 'percent' }, (body) => { body.unit.kind = 'index' }])
  refused((change) => types('qa-homes', change), [(body) => { body.unit.kind = 'index' }, (body) => { body.every = 'quarter' }, (body) => { body.series.reverse() }, (body) => { body.series[0].points[3].value = 100.5 }, (body) => { body.series[1].points[3].value = -1 }, (body) => { body.ranges[0].changes[0].unit = 'percent' }])
  refused((change) => incomes('qa-homes', change), [(body) => { body.basis = 'after_inflation' }])
  refused((change) => loans('qa-homes', change), [(body) => { body.measures[0].unit = { kind: 'percent', currency: null } }, (body) => { body.measures[0].every = 'month' }])
  refused((change) => commercial('qa-homes', change), [(body) => { body.propertyKind = 'land' }, (body) => { body.basis = 'after_inflation' }, (body) => { body.unit.kind = 'percent' }, (body) => { body.every = 'week' }, (body) => { body.series.reverse() }, (body) => { body.sameStart[0].changes[0].to = '2023-01-01' }, (body) => { body.ranges = [] }])
})

test('each block asks its own question on the reader’s day, and only a country without a line has nothing', async () => {
  const before = globalThis.fetch, url = process.env.BACKEND_BASE_URL, error = console.error, asked: string[] = []
  process.env.BACKEND_BASE_URL = 'http://stub.test'
  console.error = () => {}
  globalThis.fetch = (async (input: Json) => { const { pathname, searchParams, search } = new URL(String(input?.url ?? input)); asked.push(decodeURIComponent(pathname) + search); const came = instrumentPropertyFixture(pathname, searchParams); return new Response(JSON.stringify(came.body), { status: came.status, headers: { 'content-type': 'application/json' } }) }) as typeof fetch
  try {
    const all = (slug: string, known: string | null = null) => Promise.all([homePrices, loanRates, homesAndIncomes, loansAgreed].map((read) => read(`country:${slug}`, known)))
    assert.deepEqual((await all('qa-homes')).map(({ state }) => state), Array(4).fill('ready'))
    assert.deepEqual(asked, ['house_price_index_real', 'new_home_loan_rate', 'price_to_income', 'new_home_loans'].map((line) => `/v1/instruments/country:qa-homes/study?line=${line}`))
    assert.equal((await commercialPrices('country:qa-homes', null)).state, 'ready')
    assert.equal(asked.at(-1), '/v1/instruments/country:qa-homes/study?line=commercial_property_prices')
    assert.deepEqual(await all('qa-homes-none'), Array(4).fill(ready(null)))
    // A line that the backend does not know is not one that the country is without.
    for (const read of [commercialPrices, loanTypes, averagePrice]) assert.deepEqual([await read('country:qa-homes-old', null), await read('country:qa-homes-down', null), await read('country:qa-homes-none', null)], [ready(NOT_YET), { state: 'failed' }, ready(null)])
    assert.equal((await loanTypes('country:qa-homes', null)).state, 'ready')
    assert.equal(asked.at(-1), '/v1/instruments/country:qa-homes/study?line=new_home_loans_variable')
    for (const slug of ['qa-homes-old', 'qa-homes-down']) assert.deepEqual(await all(slug), Array(4).fill({ state: 'failed' }), slug)
    assert.deepEqual(await all('qa-homes', '2020-06-30'), Array(4).fill({ state: 'unkept', day: '2020-06-30' }))
    assert.match(asked.at(-1)!, /&known_on=2020-06-30$/)
    // Without a past day, an address that is not there is a failure.
    globalThis.fetch = (async () => new Response('{}', { status: 404, headers: { 'content-type': 'application/json' } })) as typeof fetch
    assert.deepEqual(await all('qa-homes-few'), Array(4).fill({ state: 'failed' }))
  } finally { globalThis.fetch = before; console.error = error; if (url === undefined) delete process.env.BACKEND_BASE_URL; else process.env.BACKEND_BASE_URL = url }
})
