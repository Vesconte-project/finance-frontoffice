import assert from 'node:assert/strict'
import test from 'node:test'
import { GET } from '../app/api/instruments/[id]/market-companies/route'
import { aboveWords, besideWords, bondWords, firstAbove, listedWords, stepsOf, whyUncounted, type CompaniesAbove } from '../lib/instruments/above-bonds'
import { AnswerError } from '../lib/instruments/contract'
import { readCompaniesAbove, readCompanyPage } from '../lib/instruments/country-companies-reader'
import { earnedWords, profitBars, profitWords, whyNoMiddle } from '../lib/instruments/profit-yields'
import { companiesAbove } from '../lib/instruments/country-source'
// The answers of the stub backend.
const { instrumentMarketCompaniesFixture } = require('../../e2e/fixtures/instrument-market-companies.mjs') as { instrumentMarketCompaniesFixture: (path: string, search: URLSearchParams) => { status: number; body: unknown } | null } // eslint-disable-line @typescript-eslint/no-require-imports

/* The companies beside a yield of a government's bonds: how the answer is read, how it is drawn and said, and what a backend without it becomes. */

type Json = any // eslint-disable-line @typescript-eslint/no-explicit-any -- answers with whatever one test changes in them
const LINE = '10y', sent = (slug: string, more = ''): Json => structuredClone(instrumentMarketCompaniesFixture(`/v1/instruments/yields:${slug}/market-companies`, new URLSearchParams(`over=${LINE}&sort=dividendYield${more}`))!.body)
const read = (slug: string, change: (body: Json) => void = () => {}) => { const body = sent(slug); change(body); return readCompaniesAbove(body, `yields:${slug}`, LINE) }
const refused = (change: (body: Json) => void, slug = 'qa-land') => assert.throws(() => read(slug, change), AnswerError)
/** Every company that the stub has there, counted again from its rows. */
const everyOne = () => sent('qa-old', '&limit=500').list.rows as { dividendYield: number | null; priceToEarnings: number | null; without: Record<string, string> }[]
const total = (steps: readonly { count: number }[]) => steps.reduce((sum, { count }) => sum + count, 0)

test('those above the bond are counted, and the list has them alone', () => {
  const { on, companies, over, list, sources } = read('qa-land')!, paid = everyOne().flatMap(({ dividendYield }) => (dividendYield === null ? [] : [dividendYield * 100]))
  assert.deepEqual([on, companies, over.line, over.date, over.missing], ['2026-12-23', 260, LINE, '2026-12-22', null])
  assert.deepEqual([over.of, over.companies, over.paidNothing], [paid.length, paid.filter((one) => one > over.value!).length, paid.filter((one) => one === 0).length])
  assert.equal(list.count, over.companies)
  assert.ok(list.rows.length > 0 && list.rows.every(({ dividendYield }) => dividendYield! > over.value!))
  assert.deepEqual(sources.map(({ words }) => words), ['Source: company filings.', 'Source: Yahoo Finance.'])
})

test('the bars hold each company once, and say how many of the one the yield falls in are above it', () => {
  const { over } = read('qa-land')!, { bins, none } = stepsOf(over), paid = everyOne().flatMap(({ dividendYield }) => (dividendYield === null ? [] : [dividendYield * 100]))
  assert.deepEqual([none, none + total(bins)], [over.paidNothing, over.of])
  const cut = bins.filter(({ past }) => past !== undefined)
  assert.equal(cut.length, 1)
  assert.ok(cut[0].from <= over.value! && over.value! < cut[0].to)
  assert.equal(cut[0].past, paid.filter((one) => one > over.value! && one < cut[0].to).length)
  const { open, from, to } = bins.at(-1)!
  assert.deepEqual([open, to - from, bins.filter((bin) => bin.open).length], [true, 0.5, 1])
})

test('a yield on the edge of a bar is of the bar that begins there', () => {
  const edge = (value: number, companies: number) => stepsOf({ line: LINE, value, date: '2026-12-22', companies, of: 10, without: {}, paidNothing: 1, missing: null, steps: [{ from: 0, to: 0.5, companies: 4 }, { from: 0.5, to: 1, companies: 3 }, { from: 1, to: null, companies: 3 }] }).bins.map(({ past }) => past)
  assert.deepEqual(edge(0.5, 5), [undefined, 2, undefined])
  assert.deepEqual(edge(0, 9), [6 - 3, undefined, undefined])
  assert.deepEqual(edge(1.2, 2), [undefined, undefined, 2])
  assert.deepEqual(edge(-0.4, 10), [undefined, undefined, undefined])
  // Nothing paid is above a yield under zero, and not above a yield of zero.
  const apart = (value: number) => stepsOf({ ...read('qa-land')!.over, value }).none
  assert.deepEqual([apart(-0.01), apart(0), apart(0.01)], [0, read('qa-land')!.over.paidNothing, read('qa-land')!.over.paidNothing])
})

test('the words are true above zero, under zero, for one company and for the euro area', () => {
  const land = read('qa-land')!.over, under = read('qa-under')!.over
  assert.equal(aboveWords(land), `of ${land.of} have a dividend yield above the 10-year, ${land.value!.toFixed(2)}% on Dec 22, 2026`)
  assert.match(aboveWords({ ...land, companies: 1 }), / has a dividend yield /)
  assert.equal(bondWords(land), `10-year, ${land.value!.toFixed(2)}%`)
  assert.ok(under.value! < 0)
  // Those that paid nothing are above it: they are in the count and in the bars, and the words say it.
  assert.deepEqual([under.companies, stepsOf(under).none, total(stepsOf(under).bins)], [under.of, 0, under.of])
  assert.match(besideWords('yields:qa-under', under), new RegExp(`${under.paidNothing} paid nothing, which is above a yield under zero\\.`))
  assert.doesNotMatch(besideWords('yields:qa-land', land), /paid nothing|AAA/)
  assert.match(besideWords('yields:qa-land', land), / 30 other companies have no known dividend yield and are not counted\.$/)
  assert.match(besideWords('yields:qa-land', { ...land, without: { checking: 1 } }), / 1 other company has no known dividend yield and is not counted\.$/)
  assert.match(besideWords('yields:euro-area', read('euro-area')!.over), /Companies of every euro country, beside bonds of the governments rated AAA alone\./)
  for (const words of [aboveWords(land), besideWords('yields:euro-area', under)]) { assert.doesNotMatch(words, /pays? more/); for (const one of words.split('. ')) assert.ok(one.split(' ').length <= 20, one) }
})

test('too few companies, and bonds without a yield, say why and keep the list', () => {
  const few = read('qa-few')!, old = read('qa-old')!
  assert.deepEqual([few.over.missing, few.over.companies, few.over.steps, few.list.count], ['few_companies', null, [], 1])
  assert.deepEqual([old.over.missing, old.over.value, old.over.companies, old.list.count, bondWords(old.over)], ['no_yield', null, null, 260, null])
  assert.ok(stepsOf(old.over).bins.every(({ past }) => past === undefined))
  assert.match(listedWords(old.list, false), /^Without a yield to compare with, every company is here\./)
  assert.doesNotMatch(listedWords(read('qa-land')!.list, true), /every company/)
  assert.deepEqual([whyUncounted(few.over, few.companies), whyUncounted(few.over, 40), whyUncounted(old.over, old.companies)], ['Fewer than 5 companies', 'Too few dividend yields', 'No bond yield of the last week'])
  // Fewer than five, and no yield either.
  assert.equal(read('qa-few', (body) => { Object.assign(body.over, { value: null, date: null, missing: 'no_yield' }); body.profitYields.missing = 'no_yield'; body.list = { ...body.list, count: 3, rows: [] } })!.over.missing, 'no_yield')
})

test('nobody there, countries that are not known and a backend that has only countries are no answer at all', () => {
  for (const slug of ['qa-long-none', 'qa-unplaced', 'qa-older']) assert.equal(read(slug), null, slug)
})

test('an answer that does not add up is refused', () => {
  refused((body) => { body.over.line = '2y' })
  refused((body) => { delete body.over })
  refused((body) => { body.over.date = null })
  refused((body) => { body.over.of -= 1 })
  refused((body) => { body.over.companies = null })
  refused((body) => { body.over.missing = 'no_yield' })
  refused((body) => { body.over.missing = 'closed' })
  refused((body) => { body.over.bins[3].companies += 1 })
  refused((body) => { body.over.bins[3].to += 0.1 })
  refused((body) => { body.over.bins.at(-1).to = 6.5 })
  refused((body) => { body.over.bins = [] })
  refused((body) => { body.over.paidNothing = body.over.bins[0].companies + 1 })
  refused((body) => { body.over.companies += 40; body.list.count += 40 })
  refused((body) => { body.list.count -= 1 })
  refused((body) => { body.list.rows.at(-1).dividendYield = body.over.value / 100 })
  refused((body) => { body.instrument.kind = 'country' })
})

test('the profits over the price are counted beside the same yield, with the losses apart from what nobody knows', () => {
  const { profits, over, companies } = read('qa-land')!, all = everyOne(), earned = all.flatMap(({ priceToEarnings }) => (priceToEarnings === null ? [] : [100 / priceToEarnings])).sort((one, other) => one - other)
  assert.ok(profits)
  assert.deepEqual([profits.of, profits.losses], [earned.length, all.filter(({ without }) => without.priceToEarnings === 'loss').length])
  assert.equal(profits.companies, earned.filter((one) => one > over.value!).length)
  assert.equal(profits.of + profits.losses + Object.values(profits.without).reduce((sum, some) => sum + some, 0), companies)
  assert.ok(profits.losses > 0 && !('loss' in profits.without) && Object.keys(profits.without).length > 0)
  // With the losses as the lowest: so many of all are under the middle one.
  assert.ok(Math.abs(profits.losses + earned.filter((one) => one < profits.middle!).length - (profits.of + profits.losses) / 2) <= 1)
  const bars = profitBars(profits, over), cut = bars.filter(({ past }) => past !== undefined)
  assert.deepEqual([total(bars), cut.length, cut[0].past], [profits.of, 1, earned.filter((one) => one > over.value! && one < cut[0].to).length])
  assert.deepEqual([bars.at(-1)!.open, bars.at(-1)!.to - bars.at(-1)!.from], [true, 1])
})

test('the words of the profits are of today, and call no share cheap or dear', () => {
  const { profits, over } = read('qa-land')!, under = read('qa-under')!, area = read('euro-area')!
  assert.equal(earnedWords(profits!, over), `of ${profits!.of + profits!.losses} companies counted are above the 10-year, ${over.value!.toFixed(2)}% on Dec 22, 2026`)
  assert.match(earnedWords({ ...profits!, companies: 1 }, over), /^of \d+ companies counted is above /)
  const said = profitWords('yields:qa-land', profits!, over)
  assert.match(said, /^Today only, for the companies on this site based in the country\. Profit of the last 12 months, over the share price\. The source does not say when those months end, and it differs by company\./)
  assert.match(said, new RegExp(`Of those counted, ${profits!.losses} had a loss or no profit: they stand apart, and count as the lowest\\.`))
  assert.match(said, / \d+ other companies have no known profit over price and are not counted\./)
  assert.match(said, /The interest of a bond is agreed beforehand; a profit is not, and is seldom paid out whole\.$/)
  assert.match(profitWords('yields:qa-land', { ...profits!, losses: 1, without: { checking: 1 } }, over), / Of those counted, 1 had a loss or no profit: it stands apart, and counts as the lowest\. 1 other company has no known profit over price and is not counted\./)
  assert.doesNotMatch(profitWords('yields:qa-land', { ...profits!, losses: 0, without: {} }, over), /loss|other compan/)
  assert.match(profitWords('yields:qa-under', under.profits!, under.over), /A loss is not above the bond’s yield, even one under zero\./)
  assert.match(said, / A share can be in another currency than the bond\. /)
  assert.doesNotMatch(said, /under zero|euro/)
  // Without a chart nothing stands apart in it, nor is anything the lowest.
  const few = profitWords('yields:qa-few', { ...profits!, of: 3, losses: 1, steps: [], middle: null, companies: null, missing: 'few_companies', without: { currency: 6 } }, over)
  assert.match(few, / 1 company had a loss or no profit\. 6 other companies have no known profit over price and are not counted\. /)
  assert.doesNotMatch(few, /apart|lowest|Of those/)
  assert.match(profitWords('yields:euro-area', area.profits!, area.over), /^Today only, for the companies on this site based in a euro country\..* The bonds are of the governments rated AAA alone\./)
  for (const words of [said, profitWords('yields:euro-area', under.profits!, under.over)]) { assert.doesNotMatch(words, /cheap|dear|expensive|better|\b[Ww]e\b|\b[Oo]ur\b/); for (const one of words.split('. ')) assert.ok(one.split(' ').length <= 20, one) }
})

test('without a middle company or a yield the block says why', () => {
  const few = read('qa-few')!, old = read('qa-old')!
  assert.deepEqual([few.profits!.missing, few.profits!.middle, few.profits!.steps, whyNoMiddle(few.profits!, few.companies), whyNoMiddle(few.profits!, 40)], ['few_companies', null, [], 'Fewer than 5 companies', 'Too few known figures'])
  assert.deepEqual([old.profits!.missing, old.profits!.companies, typeof old.profits!.middle], ['no_yield', null, 'number'])
  assert.ok(profitBars(old.profits!, old.over).every(({ past }) => past === undefined))
  const lost = read('qa-land', ({ profitYields: said }) => Object.assign(said, { of: 100, losses: 100, middle: null, companies: 10, without: { checking: 60 }, bins: [{ from: 0, to: 1, companies: 60 }, { from: 1, to: null, companies: 40 }] }))
  assert.equal(whyNoMiddle(lost!.profits!, lost!.companies), 'Half or more of those counted had no profit')
  // A backend that counts the dividends alone: the profits wait, and the rest stays.
  const before = read('qa-land', (body) => { delete body.profitYields })!
  assert.deepEqual([before.profits, before.over.missing], [null, null])
})

test('profits that do not add up are refused', () => {
  const wrong = (change: (profits: Json) => void, slug = 'qa-land') => refused((body) => change(body.profitYields), slug)
  wrong((said) => { said.of -= 1 })
  wrong((said) => { said.losses += 1 })
  wrong((said) => { said.without = { ...said.without, loss: said.losses }; said.losses = 0 })
  wrong((said) => { said.companies = null })
  wrong((said) => { said.companies = said.of + 1 })
  wrong((said) => { said.companies = 0 })
  wrong((said) => { said.middle = null })
  wrong((said) => { said.middle = -1 })
  wrong((said) => { said.missing = 'no_yield' })
  wrong((said) => { said.missing = 'few_companies' })
  wrong((said) => { said.bins = [] })
  wrong((said) => { said.bins[3].companies += 1 })
  wrong((said) => { said.bins.at(-1).to = 12 })
  wrong((said) => { said.missing = null; said.companies = 1 }, 'qa-old')
})

test('a page of the list is read with its maturity, and a sector is a part of those above', () => {
  const asked = { ...firstAbove(LINE), sector: 'Energy' }, part = sent('qa-land', '&sector=Energy')
  const page = readCompanyPage(part, 'yields:qa-land', asked)
  assert.ok(page.count > 0 && page.count < part.over.companies && page.rows.every(({ sector }) => sector === 'Energy'))
  assert.throws(() => readCompanyPage(part, 'yields:qa-land', { ...asked, over: '2y' }), AnswerError)
})

/** Every request that leaves, with what answers it. */
async function backend(answer: (url: URL) => { status: number; body: unknown }, ask: () => Promise<unknown>) {
  const held = globalThis.fetch, urls: string[] = [], set = process.env.BACKEND_BASE_URL
  process.env.BACKEND_BASE_URL = 'https://backend.test'
  globalThis.fetch = (async (input: RequestInfo | URL) => { const url = new URL(String(input instanceof Request ? input.url : input)), { status, body } = answer(url); urls.push(`${decodeURIComponent(url.pathname)}${url.search}`); return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } }) }) as typeof fetch
  try { return { came: await ask() as Json, urls } } finally { globalThis.fetch = held; if (set === undefined) delete process.env.BACKEND_BASE_URL; else process.env.BACKEND_BASE_URL = set }
}
const stub = (url: URL) => instrumentMarketCompaniesFixture(url.pathname, url.searchParams)!

test('one request has both blocks, a backend that does not know it has none, and a chosen day asks for nothing', async () => {
  const real = await backend(stub, () => companiesAbove('yields:qa-land', null, LINE))
  assert.equal((real.came.data as CompaniesAbove).over.line, LINE)
  assert.deepEqual(real.urls, ['/v1/instruments/yields:qa-land/market-companies?over=10y&sort=dividendYield'])
  for (const status of [404, 422]) assert.deepEqual((await backend(() => ({ status, body: { detail: 'none' } }), () => companiesAbove(`yields:qa-none-${status}`, null, LINE))).came, { state: 'ready', data: null })
  assert.equal((await backend(stub, () => companiesAbove('yields:qa-partial', null, LINE))).came.state, 'failed')
  const kept = await backend(stub, () => companiesAbove('yields:qa-land', '2026-12-01', LINE))
  assert.deepEqual([kept.came.state, kept.urls], ['unkept', []])
})

test('the local route takes a maturity for bonds alone', async () => {
  const at = (id: string, query: string) => backend(stub, async () => (await GET(new Request(`https://site.test/api/instruments/${id}/market-companies?${query}`), { params: Promise.resolve({ id }) })).status)
  const known = await at('yields:qa-land', 'set=based&sort=value&page=0&over=10y')
  assert.equal(known.came, 200)
  assert.match(known.urls[0], /over=10y/)
  for (const [id, query] of [['yields:qa-land', 'set=based&sort=value&page=0'], ['yields:qa-land', 'set=listed&sort=value&page=0&over=10y'], ['yields:qa-land', 'set=based&sort=value&page=0&over=ten'], ['yields:qa-land', 'set=based&sort=value&page=0&over=99y'], ['yields:qa-land', 'set=based&sort=value&page=0&over='], ['country:qa-north', 'set=based&sort=value&page=0&over=10y']]) {
    const { came, urls } = await at(id, query)
    assert.ok(came >= 400 && came < 500 && !urls.length, `${id} ${query}: ${came}`)
  }
})
