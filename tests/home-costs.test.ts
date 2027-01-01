import assert from 'node:assert/strict'
import test from 'node:test'
import { changed, homeView, investedIn, isChanged, letPastView, noPast, opensHeld, orderOf, overlap, pastView, resetIn, settled, sharedView, UNCHANGED, valuesOf, type HomeChanges, type HomeCosts, type HomeView, type MoverRow } from '../lib/instruments/home-costs'
import { readHomeCosts } from '../lib/instruments/home-costs-reader'
import { ROOM_HOMES } from '../lib/instruments/home-costs-room'

const { instrumentPropertyFixture } = require('../../e2e/fixtures/instrument-property.mjs') as { instrumentPropertyFixture: (path: string, query: URLSearchParams) => { body: unknown } | null } // eslint-disable-line @typescript-eslint/no-require-imports -- the tests compile to CommonJS
const of = (slug: string): HomeCosts => readHomeCosts(instrumentPropertyFixture(`/v1/instruments/country:${slug}/home-costs`, new URLSearchParams())!.body, `country:${slug}`)!
/** With the year of rent that a reader wrote, in % of the price. */
const rented = (costs: HomeCosts): HomeCosts => ({ ...costs, buying: costs.buying.map((one) => (one.key === 'rent' ? { ...one, value: 4, low: 3, high: 5 } : one)) })
const OPEN = of('qa-homes'), ALL = rented(OPEN), RENTLESS = rented(of('qa-homes-asked')), BARE = rented(of('qa-homes-few'))
/** All that a view says, without what it writes amounts with. */
const seen = (view: object) => JSON.parse(JSON.stringify(view)) as unknown
const rowIn = (costs: HomeCosts, changes: HomeChanges, id: string): MoverRow => { const view = homeView(costs, changes), found = [...view.moves.groups, ...view.movesReturn.groups].flatMap(({ rows }) => rows).find((row) => row.id === id); assert.ok(found, id); return found }
const stat = (stats: readonly { label: string; value: string }[], label: RegExp) => stats.find((one) => label.test(one.label))?.value

test('the headline, the marks and the sentences are of one answer', () => {
  const { today } = homeView(ALL, UNCHANGED)
  assert.equal(today.headline, 'The owner has more from year 8')
  assert.equal(today.crossing, 8)
  assert.ok(today.owner[8] > today.renter[8] && today.owner[7] <= today.renter[7])
  assert.equal(today.said[2], 'At 4% a year, the owner has more from year 4. At 0%, from year 27.')
  assert.equal(today.last, 20)
  assert.equal(homeView(ALL, changed(ALL, UNCHANGED, 'b:years', 21)).today.last, 30)
})

test('the band is drawn over the lengths that were sent, and stops where they do', () => {
  assert.deepEqual(homeView(BARE, UNCHANGED).today.band.map(({ year }) => year), Array.from({ length: 16 }, (_, year) => year).filter((year) => year <= BARE.prices!.changes.filter(({ years }) => years <= 20).length))
  const none = homeView({ ...ALL, prices: null }, UNCHANGED).today
  assert.deepEqual([none.band, none.legend.band, none.said.length], [[], null, 1])
  // A length that nobody measured has no worst and best of it.
  const far = homeView(BARE, changed(BARE, UNCHANGED, 'b:years', 25)).today
  assert.ok(far.said.every((line) => !/Worst|Best|overlap/.test(line)))
})

test('"never" is only of an owner who never has more', () => {
  const at = (change: number) => homeView(ALL, changed(ALL, UNCHANGED, 'b:home_prices', change)).today.headline
  assert.equal(at(-5), 'The owner never has more in 30 years')
  assert.match(at(4), /^The owner has more from year \d+$/)
})

test('rent and fees are in money a month where the price is known, and keep their amount when it changes', () => {
  assert.equal(rowIn(ALL, UNCHANGED, 'b:rent').text, '€867')
  const dearer = changed(ALL, UNCHANGED, 'b:price', 520_000)
  assert.equal(rowIn(ALL, dearer, 'b:rent').text, '€867')
  assert.equal(Number(valuesOf(ALL, dearer).buying.rent.toFixed(6)), 2)
  assert.equal(rowIn(BARE, UNCHANGED, 'b:rent').text, '4.0%')
  // The first price of a country without one is of a home with the same year of rent.
  assert.equal(valuesOf(BARE, changed(BARE, UNCHANGED, 'b:price', 200_000)).buying.rent, 4)
  // No money is named that the answer does not name.
  const unnamed = { ...BARE, currency: null }
  assert.equal(rowIn(unnamed, changed(unnamed, UNCHANGED, 'b:price', 200_000), 'b:rent').text, '667')
  assert.equal(rowIn(BARE, changed(BARE, UNCHANGED, 'b:price', 200_000), 'b:rent').text, '€667')
})

test('a changed figure is the reader’s and still says what was published; taken back, it is as before', () => {
  const mine = changed(ALL, UNCHANGED, 'b:loan_rate', 5), row = rowIn(ALL, mine, 'b:loan_rate')
  assert.deepEqual([row.published, row.text, row.small], [false, '5.00%', 'Your figure. Qa Bank, new and renegotiated home loans, Oct 2026: 3.20%'])
  assert.equal(isChanged(mine, 'buying'), true)
  const back = changed(ALL, mine, 'b:loan_rate', null)
  assert.equal(isChanged(back, 'buying'), false)
  assert.deepEqual(seen(homeView(ALL, back)), seen(homeView(ALL, UNCHANGED)))
  assert.equal(rowIn(ALL, UNCHANGED, 'b:loan_rate').published, true)
})

test('a reset puts back every figure of its chapter, also those that another choice hides, and none of the other', () => {
  const put = (changes: HomeChanges, ...rows: [string, number][]) => rows.reduce((all, [id, value]) => changed(ALL, all, id, value), changes)
  const shown = (view: HomeView['moves'] | HomeView['movesReturn'], id: string) => view.groups.some(({ rows }) => rows.some((row) => row.id === id))
  // Rooms, then the whole home again: the rows of the rooms are gone, and what was written in them is not.
  const rooms = put(UNCHANGED, ['l:let_by_room', 1], ['l:rooms', 8], ['r:upkeep', 3], ['l:let_by_room', 0]), whole = changed(ALL, rooms, 'l:let_by_room', null)
  assert.equal(shown(homeView(ALL, whole).movesReturn, 'l:rooms'), false)
  assert.deepEqual([isChanged(whole, 'letting'), isChanged(whole, 'buying')], [true, false])
  assert.deepEqual(resetIn(whole, 'letting'), UNCHANGED)
  assert.equal(valuesOf(ALL, put(resetIn(whole, 'letting'), ['l:let_by_room', 1])).letting.rooms, valuesOf(ALL, UNCHANGED).letting.rooms)
  // A return on shares, hidden once the money is in the bonds, and the money that is in them.
  const shares = investedIn(ALL, UNCHANGED, 'shares', 6)!, bonds = investedIn(ALL, shares, 'government_bonds')!
  assert.equal(shown(homeView(ALL, bonds).moves, 'i:shares'), false)
  for (const changes of [shares, bonds, { ...UNCHANGED, invested: 'shares' as const }]) assert.deepEqual([isChanged(changes, 'buying'), isChanged(changes, 'letting'), resetIn(changes, 'buying')], [true, false, UNCHANGED])
  // A price moves the rent and the fees that are in money, and a reset moves them back.
  const both = put(shares, ['b:building_fees', 1], ['b:price', 400_000], ['l:management', 9])
  assert.deepEqual(resetIn(both, 'buying'), changed(ALL, UNCHANGED, 'l:management', 9))
  const bought = resetIn(both, 'letting')
  assert.deepEqual([bought.own, bought.invested, isChanged(bought, 'letting')], [['i:shares', 'b:building_fees', 'b:price'], 'shares', false])
})

test('without a loan rate nothing is borrowed, and with one the loan is back in both chapters', () => {
  const none = homeView(BARE, UNCHANGED), ids = none.moves.groups.flatMap(({ rows }) => rows.map(({ id }) => id))
  assert.ok(!ids.includes('b:own_money') && !ids.includes('b:loan_years'))
  assert.equal(stat(none.today.stats, /Loan payment/), undefined)
  assert.ok(none.otherPrices.items.every(({ loan }) => loan === null))
  const some = homeView(BARE, changed(BARE, UNCHANGED, 'b:loan_rate', 3))
  assert.equal(stat(some.today.stats, /Loan payment/), '4.0% a year')
  assert.equal(some.otherPrices.withLoan, true)
  assert.doesNotMatch(some.today.about, /without a loan/)
})

test('shares count once the reader says what they return', () => {
  assert.equal(investedIn(ALL, UNCHANGED, 'shares'), null)
  const shares = investedIn(ALL, UNCHANGED, 'shares', 6)!
  assert.equal(valuesOf(ALL, shares).buying.invested, 6)
  assert.equal(rowIn(ALL, shares, 'i:shares').small, 'Your figure, shares')
  assert.equal(stat(homeView(ALL, shares).first.stats, /Same money/), '6.0% a year')
  const bonds = investedIn(ALL, shares, 'government_bonds')!
  assert.equal(valuesOf(ALL, bonds).buying.invested, 3.1)
  assert.deepEqual(investedIn(ALL, bonds, 'shares'), shares)
  assert.equal(changed(ALL, shares, 'i:shares', null).invested, 'government_bonds')
})

test('by the room, the rows, the empty months and the upkeep are of rooms', () => {
  const rooms = changed(ALL, UNCHANGED, 'l:let_by_room', 1), whole = homeView(ALL, UNCHANGED), view = homeView(ALL, rooms), ids = view.movesReturn.groups.flatMap(({ rows }) => rows.map(({ id }) => id))
  assert.ok(['l:rooms', 'l:room_rent', 'r:empty_months', 'r:upkeep'].every((id) => ids.includes(id)) && !ids.includes('l:empty_months'))
  assert.ok(Math.abs(view.first.rent.value / whole.first.rent.value - 1.5) < 1e-9)
  assert.equal(view.first.taken[0].label, '1.5 empty months')
  // What an owner who lives there pays is not changed by how it would be let.
  assert.deepEqual(seen(view.today), seen(whole.today))
})

test('loan interest comes off the rent for tax only where a loss comes off the salary, and the page says which', () => {
  const taxAt = (rate: number, off: number) => { const { first } = homeView(ALL, changed(ALL, changed(ALL, UNCHANGED, 'l:loss_off_salary', off), 'b:loan_rate', rate)); return { tax: first.taken.find(({ label }) => /Tax on rent/.test(label))?.value ?? 0, note: first.note! } }
  assert.equal(taxAt(1, 0).tax, taxAt(2, 0).tax)
  assert.ok(taxAt(1, 0).tax > 0 && taxAt(1, 1).tax < taxAt(1, 0).tax)
  assert.match(taxAt(1, 0).note, /^Loan interest is not taken off the rent for tax/)
  assert.match(taxAt(1, 1).note, /^Loan interest is taken off the rent for tax/)
  assert.match(homeView(ALL, UNCHANGED).today.note, /No tax on gains is counted on the owner’s home\./)
})

test('what is lost is red, and more than all of it is words and no number', () => {
  const { first, otherPrices } = homeView(ALL, changed(ALL, UNCHANGED, 'b:home_prices', -10))
  assert.equal(first.stats[2].value, 'Less than nothing came back')
  assert.equal(first.stats[2]['down' as never], undefined)
  assert.equal(otherPrices.stats.at(-1)!['down' as never], true)
  assert.ok(homeView(ALL, UNCHANGED).today.stats.every((one) => !('down' in one)))
})

test('the rows begin with what moves the result most, and what is still to be added is last', () => {
  const { groups } = homeView(BARE, UNCHANGED).moves, order = orderOf(groups), at = (id: string) => order.indexOf(id)
  assert.ok(at('b:years') < at('b:price') && at('b:rents') < at('b:loan_rate') && at('b:upkeep') < at('b:insurance'))
  assert.equal(order.length, groups.flatMap(({ rows }) => rows).length)
})

test('the past counts the years it was sent, and says how many stretches are separate', () => {
  const past = pastView(ALL, UNCHANGED, 10, null)!, { past: sent } = ALL, hold = 'holds' in sent ? sent.holds[1] : null
  assert.deepEqual(past.items.map(({ year }) => year), hold!.bought)
  assert.equal(past.headline, `The owner had more after buying in ${past.items.filter(({ difference }) => difference! > 0).length} of ${hold!.bought.length} years`)
  assert.equal(past.overlaps, `The ten years overlap: only ${hold!.separate} separate stretches since 1984.`)
  assert.equal(past.chosen, hold!.bought.at(-1))
  assert.equal(pastView(ALL, UNCHANGED, 10, 1990)!.one.title, 'Bought in 1990')
  // A year that this length has not got is not kept from the last one.
  assert.equal(pastView(ALL, UNCHANGED, 20, 2015)!.chosen, 2005)
  assert.deepEqual([past.holds, opensHeld(ALL)], [[5, 10, 20], 10])
  assert.equal(overlap(20, 1, 1990), 'The twenty years overlap: only 1 separate stretch since 1990.')
})

test('the past price is today’s moved back by the index, and what the reader changes moves the past too', () => {
  const past = pastView(ALL, UNCHANGED, 10, 1990)!, index = 'years' in ALL.past ? ALL.past.years.find(({ year }) => year === 1990)!.price : 0, now = 'now' in ALL.past ? ALL.past.now.price : 0
  assert.ok(now > 101)
  assert.equal(stat(past.one.stats, /Home price/), `€${Math.round((260_000 * index) / now).toLocaleString('en-US')}`)
  const costly = pastView(ALL, changed(ALL, UNCHANGED, 'b:upkeep', 3), 10, 1990)!
  assert.ok(costly.items.every(({ difference }, at) => difference! < past.items[at].difference!))
  assert.equal(letPastView(BARE, UNCHANGED, 10)!.withLoan, false)
  assert.match(pastView(BARE, UNCHANGED, 10, null)!.about, /bought without a loan$/)
  // Rates of loans of today are not those of the past, which nobody published here.
  assert.equal(letPastView(BARE, changed(BARE, UNCHANGED, 'b:loan_rate', 3), 10)!.withLoan, false)
})

test('who pays in full has the years before the first loan rate too, in each chapter by its own money', () => {
  const years = (view: { items: readonly { year: number }[] } | null) => [view!.items[0].year, view!.items.length], whole = changed(ALL, UNCHANGED, 'b:own_money', 100), letWhole = changed(ALL, UNCHANGED, 'l:own_money', 100)
  assert.deepEqual([years(pastView(ALL, UNCHANGED, 10, null)), years(letPastView(ALL, UNCHANGED, 10))], [[1984, 32], [1984, 32]])
  assert.deepEqual([years(pastView(ALL, whole, 10, null)), years(letPastView(ALL, whole, 10))], [[1978, 38], [1984, 32]])
  assert.deepEqual([years(pastView(ALL, letWhole, 10, null)), years(letPastView(ALL, letWhole, 10))], [[1984, 32], [1978, 38]])
  assert.match(pastView(ALL, UNCHANGED, 10, null)!.note, /^With a loan, from 1984\. Paid in full, from 1978\./)
  assert.match(pastView(ALL, whole, 10, null)!.note, /^From 1978, the first year with prices, rents and bond yields\./)
})

test('with too few years of loan rates the lengths are those left, and with none it says from when who pays in full has a past', () => {
  const past = ALL.past as Extract<HomeCosts['past'], { holds: unknown }>, only = (kept: number) => ({ ...ALL, past: { ...past, holds: past.holds.map((one) => (one.years <= kept ? one : { ...one, separate: 0, bought: [] })) } })
  assert.deepEqual([pastView(only(5), UNCHANGED, 10, null)!.holds, pastView(only(5), UNCHANGED, 10, null)!.held], [[5], 5])
  assert.equal(pastView(only(0), UNCHANGED, 10, null), null)
  assert.deepEqual(noPast(only(0), true), { reason: 'Too few years of loan rates', also: 'Paid in full, from 1978' })
  assert.equal(noPast(only(0), false), null)
})

test('an inflation far from what home prices and rents begin with is said beside them', () => {
  const at = (value: number): HomeCosts => ({ ...ALL, inflation: { year: 2025, value } }), notes = (costs: HomeCosts) => [homeView(costs, UNCHANGED).today.note, rowIn(costs, UNCHANGED, 'b:home_prices').small, rowIn(costs, UNCHANGED, 'b:rents').small]
  for (const near of [5, -1, 2]) assert.ok(notes(at(near)).every((note) => !/Prices (rose|fell)/.test(note)), String(near))
  const [note, prices, rents] = notes(at(31.4))
  assert.match(note, /^Prices rose 31\.4% in 2025\. Home prices and rents start at 2% a year here, as in every country\./)
  assert.match(prices, /^Assumption\. Prices rose 31\.4% in 2025\./)
  assert.equal(rents, 'Assumption. Prices rose 31.4% in 2025')
  assert.match(notes(at(-2))[2], /Prices fell 2\.0% in 2025/)
})

test('of when the newest prices and rents are is said where they end more than three months apart', () => {
  const past = ALL.past as Extract<HomeCosts['past'], { now: unknown }>, notes = (priceDate: string, rentDate: string) => { const costs = { ...ALL, past: { ...past, now: { ...past.now, priceDate, rentDate } } } as HomeCosts; return [pastView(costs, UNCHANGED, 10, null)!.note, letPastView(costs, UNCHANGED, 10)!.note] }
  for (const note of notes('2026-Q3', '2025')) assert.match(note, /The newest figures are rents of 2025 and home prices of Q3 2026\./)
  for (const note of notes('2026-Q2', '2026-10')) assert.match(note, /rents of Oct 2026 and home prices of Q2 2026/)
  // A half-year ends in June or December.
  for (const [price, rent] of [['2026-S1', '2025-Q4'], ['2026-04', '2025-S2']]) assert.ok(notes(price, rent).every((note) => /newest figures/.test(note)), price)
  for (const [price, rent] of [['2026-Q3', '2026-10'], ['2026-Q2', '2026-09'], ['2025', '2025-Q4'], ['2026-Q2', '2026-Q2'], ['2026-Q2', '2026-S1'], ['2026-Q1', '2025-S2'], ['2025', '2025-S2']]) assert.ok(notes(price, rent).every((note) => !/newest figures/.test(note)), price)
})

test('a past year without a loan rate is bought with own money only, though there is a loan rate today', () => {
  const past = ALL.past as Extract<HomeCosts['past'], { years: unknown }>, bare = { ...ALL, past: { ...past, withLoan: false, loans: [], years: past.years.map((one) => ({ ...one, loanRate: null })) } } as HomeCosts
  assert.deepEqual(pastView(bare, UNCHANGED, 10, null)!.items, pastView(bare, changed(bare, UNCHANGED, 'b:own_money', 100), 10, null)!.items)
  assert.equal(pastView(bare, UNCHANGED, 10, null)!.items[0].year, 1978)
})

test('without a loan rate of today the past is of who pays in full', () => {
  const none = { ...ALL, buying: ALL.buying.map((one) => (one.key === 'loan_rate' ? { ...one, value: null, published: null } : one)) } as HomeCosts
  assert.equal(pastView(none, UNCHANGED, 10, null)!.items[0].year, 1978)
  assert.equal(letPastView(none, UNCHANGED, 10)!.withLoan, false)
})

test('which loans the past rates are of is said, and in which year they become others', () => {
  assert.match(pastView(ALL, UNCHANGED, 10, null)!.note, /Loan rates are of home loans still being paid, older ones too, 1984 to 2002; then of new and renegotiated home loans, 2003 to 2025\. Who bought then may have paid another rate\./)
  assert.doesNotMatch(pastView(BARE, UNCHANGED, 10, null)!.note, /Loan rates/)
  // Loans of years in which nobody here bought are left out: ten years after 2020 are not over.
  const later = { ...ALL, past: { ...ALL.past, loans: [{ kind: 'homes_and_other_property', from: 1984, to: 2019 }, { kind: 'new_and_renegotiated', from: 2020, to: 2025 }] } } as HomeCosts
  assert.match(pastView(later, UNCHANGED, 10, null)!.note, /Loan rates are of all mortgages, on homes and on other property, average of the year\. One home/)
  assert.match(pastView(later, UNCHANGED, 5, null)!.note, /average of the year, 1984 to 2019; then of new and renegotiated home loans, 2020 to 2025\./)
})

/* ---------- Years without a loan rate ---------- */

const ANEW = rented(of('qa-homes-anew')), TURNED = [2005, 2007, 2017, 2019]
type Known = Extract<HomeCosts['past'], { years: unknown }>
/** The same past with something else in it. */
const pastWith = (change: (past: Known) => Partial<Known>, costs = ANEW) => ({ ...costs, past: { ...(costs.past as Known), ...change(costs.past as Known) } }) as HomeCosts
/** As a backend answers that says neither why nor since when. */
const UNTOLD = pastWith(({ years }) => ({ breaks: { loans: [], rents: [], prices: [], bonds: [] }, years: years.map((one) => ({ ...one, noLoanRate: null })) }))

test('a year of buying without a loan rate keeps its place, says why, and is counted in nothing', () => {
  const past = pastView(ANEW, UNCHANGED, 5, null)!, whole = pastView(ALL, UNCHANGED, 5, null)!, empty = past.items.filter(({ gap }) => gap)
  assert.deepEqual(past.items.map(({ year }) => year), whole.items.map(({ year }) => year))
  assert.deepEqual(empty.map(({ year, difference }) => [year, difference]), [1995, ...TURNED].map((year) => [year, null]))
  assert.match(past.overlaps, /since 1984\. No loan rate for 1995: not published for the whole year\. No loan rate for 2005, 2007, 2017 and 2019: counted in another way from a month in each\.$/)
  assert.match(past.headline, new RegExp(` of ${whole.items.length - 5} years$`))
  // The other years are what they were.
  for (const { year, difference } of past.items) if (difference !== null) assert.equal(difference, whole.items.find((one) => one.year === year)!.difference)
  // Ten years after 2017 are not over: no place is kept for a home that could not have been sold.
  assert.match(pastView(ANEW, UNCHANGED, 10, null)!.overlaps, /No loan rate for 2005 and 2007: counted in another way from a month in each\.$/)
  assert.match(pastView(pastWith(({ years }) => ({ years: years.map((one) => (one.year === 2007 ? { ...one, noLoanRate: 'not_published' } : one)) })), UNCHANGED, 10, null)!.overlaps, /No loan rate for 1995 and 2007: not published for the whole year\. No loan rate for 2005: counted in another way from a month in that year\.$/)
})

test('an empty year at the end keeps its place, up to the last home that could have been sold', () => {
  const last = (costs: HomeCosts, held: number) => { const { items, overlaps, chosen } = pastView(costs, UNCHANGED, held, null)!, { year, gap } = items[items.length - 1]; return { year, lacks: gap?.said, overlaps, chosen } }
  // Figures to 2025: bought in 2005, sold in 2025. The year it opens on is one with figures.
  const twenty = last(ANEW, 20)
  assert.deepEqual([twenty.year, twenty.lacks, twenty.chosen], [2005, 'No loan rate', 2004])
  assert.match(twenty.overlaps, /No loan rate for 2005: counted in another way from a month in that year\.$/)
  // Figures to 2024: bought in 2019, sold in 2024.
  const shorter = pastWith(({ years, holds }) => ({ years: years.filter(({ year }) => year <= 2024), holds: holds.map((one) => { const own = (bought: readonly number[]) => bought.filter((year) => year + one.years <= 2024); return { ...one, bought: own(one.bought), inFull: { ...one.inFull, bought: own(one.inFull.bought) } } }) })), five = last(shorter, 5)
  assert.deepEqual([five.year, five.lacks, five.chosen], [2019, 'No loan rate', 2018])
  assert.match(five.overlaps, /No loan rate for 2005, 2007, 2017 and 2019: counted in another way from a month in each\.$/)
  // The same in letting, and no year is added where none is missing.
  assert.deepEqual(letPastView(ANEW, UNCHANGED, 20)!.items.at(-1)!.year, 2005)
  assert.deepEqual([last(ALL, 20).year, last(ALL, 20).lacks], [2005, undefined])
})

test('a year without a loan rate can be chosen, and says what it lacks in the place of its figures', () => {
  const at = (year: number, costs = ANEW) => { const { chosen, empty } = pastView(costs, UNCHANGED, 5, year)!; return [chosen, empty] }
  assert.deepEqual(at(2005), [2005, { title: 'Bought in 2005', reason: 'No loan rate', also: 'Counted in another way from a month in 2005.' }])
  assert.deepEqual(at(1995), [1995, { title: 'Bought in 1995', reason: 'No loan rate', also: 'Not published for the whole year.' }])
  assert.deepEqual(at(2005, UNTOLD), [2005, { title: 'Bought in 2005', reason: 'No loan rate', also: null }])
  assert.deepEqual(at(2006), [2006, null])
})

test('a backend that does not say why has its empty years too, and a past without one is as it was', () => {
  assert.match(pastView(UNTOLD, UNCHANGED, 5, null)!.overlaps, /since 1984\. No loan rate for 1995, 2005, 2007, 2017 and 2019\.$/)
  assert.doesNotMatch(pastView(UNTOLD, UNCHANGED, 5, null)!.note, /another way/)
  for (const view of [pastView(ALL, UNCHANGED, 5, null)!, letPastView(ALL, UNCHANGED, 5)!]) assert.doesNotMatch(JSON.stringify([view.overlaps, view.note]), /No loan rate|No bond yield|another way/)
  // Who pays in full needs no loan rate.
  const full = pastView(ANEW, changed(ANEW, UNCHANGED, 'b:own_money', 100), 5, null)!
  assert.ok(full.items.every(({ gap }) => gap === null))
  assert.doesNotMatch(full.overlaps + full.note, /loan rate/i)
  // What not even a home paid in full has is no loan rate.
  const bonds = pastWith(({ holds }) => ({ holds: holds.map((one) => ({ ...one, bought: one.bought.filter((year) => year !== 1990), inFull: { ...one.inFull, bought: one.inFull.bought.filter((year) => year !== 1990) } })) }), ALL)
  assert.match(pastView(bonds, UNCHANGED, 5, null)!.overlaps, /since 1984\. No bond yield for 1990\.$/)
})

test('a year of buying that the bond yield takes away says so, and of which year where it is a later one', () => {
  const lacks = (one: { years: number; bought: readonly number[] }) => one.bought.filter((year) => ![1999].includes(year) && !(one.years === 20 && year === 1989))
  const bonds = pastWith(({ years, holds, breaks }) => ({ breaks: { ...breaks, bonds: ['1990-01', '1999-06'] }, years: years.map((one) => (one.year === 1999 ? { ...one, bondYield: null } : one)), holds: holds.map((one) => ({ ...one, bought: lacks(one), inFull: { ...one.inFull, bought: lacks({ years: one.years, bought: one.inFull.bought }) } })) }), ALL)
  const five = pastView(bonds, UNCHANGED, 5, 1999)!, twenty = pastView(bonds, UNCHANGED, 20, 1989)!
  assert.match(five.overlaps, /since 1984\. No bond yield for 1999: counted in another way from a month in that year\.$/)
  assert.deepEqual(five.empty, { title: 'Bought in 1999', reason: 'No bond yield', also: 'Counted in another way from a month in 1999.' })
  // Kept for twenty years, a home of 1989 needs the bonds of 1999 too, and one of 1999 has its place as well.
  assert.match(twenty.overlaps, /since 1984\. No bond yield for 1999: counted in another way from a month in that year\. A home bought in 1989 needs it too\.$/)
  assert.deepEqual(twenty.items.filter(({ gap }) => gap).map(({ year }) => year), [1989, 1999])
  assert.deepEqual(twenty.empty, { title: 'Bought in 1989', reason: 'No bond yield for 1999', also: 'Counted in another way from a month in 1999.' })
  const { loan, without, bonds: same, none, said } = letPastView(bonds, UNCHANGED, 5)!.items.find(({ year }) => year === 1999)!
  assert.deepEqual([loan, without, same, none, said], [null, null, undefined, 'No bond yield', 'bond yields counted in another way'])
})

test('a bond yield of 0% or below is a yield: only the year that has none is named', () => {
  const view = (yields: Record<number, number | null>, gone: readonly number[]) => {
    const own = (bought: readonly number[]) => bought.filter((year) => !gone.includes(year))
    return pastWith(({ years, holds }) => ({ years: years.map((one) => (one.year in yields ? { ...one, bondYield: yields[one.year] } : one)), holds: holds.map((one) => (one.years === 20 ? { ...one, bought: own(one.bought), inFull: { ...one.inFull, bought: own(one.inFull.bought) } } : one)) }), ALL)
  }
  const later = pastView(view({ 1990: 0, 2000: null }, [1990, 2000]), UNCHANGED, 20, 1990)!, first = pastView(view({ 1990: null, 2000: 0 }, [1990]), UNCHANGED, 20, 1990)!
  assert.deepEqual([later.empty!.reason, first.empty!.reason], ['No bond yield for 2000', 'No bond yield'])
  assert.match(later.overlaps, /since 1984\. No bond yield for 2000\. A home bought in 1990 needs it too\.$/)
  assert.match(first.overlaps, /No bond yield for 1990\.$/)
  for (const yields of [{ 1990: 0, 2000: 0 }, { 1990: -0.005, 2000: 0 }]) {
    const whole = pastView(view(yields, []), UNCHANGED, 20, 1990)!, let_ = letPastView(view(yields, []), UNCHANGED, 20)!.items.find(({ year }) => year === 1990)!
    assert.ok(whole.empty === null && whole.items.every(({ gap }) => gap === null))
    assert.equal(whole.items.length, pastView(ALL, UNCHANGED, 20, null)!.items.length)
    assert.ok(Math.abs(let_.bonds! - (yields[1990] === 0 ? 0 : (Math.sqrt(0.995) - 1) * 100)) < 1e-9)
  }
})

test('letting keeps the place of a year without a loan rate, with its return without a loan', () => {
  const past = letPastView(ANEW, UNCHANGED, 5)!, whole = letPastView(ALL, UNCHANGED, 5)!, at = (view: typeof past, year: number) => view.items.find((one) => one.year === year)!
  assert.deepEqual(past.items.map(({ year }) => year), whole.items.map(({ year }) => year))
  for (const year of [1995, ...TURNED]) {
    const { loan, without, bonds, none } = at(past, year)
    assert.deepEqual([loan, without, bonds, none], [null, at(whole, year).without, at(whole, year).bonds, 'No loan rate'])
    assert.equal(typeof without, 'number')
  }
  assert.deepEqual([at(past, 1995).said, at(past, 2005).said, at(past, 2006).said], ['loan rates not published for the whole year', 'loan rates counted in another way', undefined])
  assert.match(past.overlaps, /counted in another way from a month in each\.$/)
  assert.match(past.headline, new RegExp(` of ${whole.items.length - 5} years`))
})

test('the note names loans counted in another way once, and since when', () => {
  const said = (held: number) => pastView(ANEW, UNCHANGED, held, null)!.note, of = 'Loan rates are of home loans still being paid, older ones too, 1984 to 2002; then of new and renegotiated home loans, 2003 to 2025. Who bought then may have paid another rate. Loan rates: counted in another way since'
  assert.ok(said(5).includes(`${of} Apr 2019, and 4 times before. `))
  // Nothing is said of a change after the last year shown.
  assert.ok(said(10).includes(`${of} Sep 2005, Jan 2007 and Oct 2007. `))
  assert.ok(said(20).includes(`${of} Sep 2005. `))
})

test('where a new way of counting is why the past begins, it is not called the first year with figures', () => {
  const since = (costs: HomeCosts) => pastView(costs, changed(costs, UNCHANGED, 'b:own_money', 100), 10, null)!.note
  assert.match(since(ALL), /From 1978, the first year with prices, rents and bond yields\./)
  const rents = since(pastWith(() => ({ breaks: { loans: [], rents: ['1977-07'], prices: [], bonds: [] } }), ALL))
  assert.match(rents, /From 1978\. Rents: counted in another way since Jul 1977\./)
  assert.doesNotMatch(rents, /first year with/)
  assert.match(since(pastWith(() => ({ breaks: { loans: [], rents: [], prices: ['1977-07'], bonds: [] } }), ALL)), /From 1978\. Home prices: counted in another way since Jul 1977\./)
})

/* ---------- Without a rent ---------- */

const same = (costs: HomeCosts, changes: HomeChanges) => { const { today } = homeView(costs, changes); return today.owner[today.years] - today.renter[today.years] }

test('until the reader writes a rent, all is at the one at which both have the same, and says so', () => {
  const view = homeView(OPEN, UNCHANGED), row = rowIn(OPEN, UNCHANGED, 'b:rent')
  assert.equal(view.rentIs, 'worked')
  assert.ok(Math.abs(same(OPEN, UNCHANGED)) < 1e-3)
  assert.equal(view.today.headline, 'Both have the same in year 10, at a rent of €788 a month')
  assert.equal(view.moves.now, 'Now, both have the same')
  assert.equal(view.today.crossing, null)
  assert.equal(view.today.said[0], 'With a lower rent the renter has more, with a higher one the owner.')
  assert.deepEqual([row.value, row.published, row.ends], [null, false, null])
  assert.equal(row.small, 'Your rent, a month. Both have the same at €788 a month. Average rent €1,105 a month per home, homes let this year or last, 2025')
  for (const { about } of [view.moves, view.gone, view.kinds, view.first, view.otherPrices, view.movesReturn]) assert.match(about, /at the rent at which both have the same/)
  assert.equal(orderOf(view.moves.groups)[0], 'b:rent')
  assert.equal(homeView(of('qa-homes-few'), UNCHANGED).today.headline, 'Both have the same in year 10, at a rent of 3.5% of the price a year')
})

test('in the table of homes, the one that the rent was worked out for has no year from which its owner has more', () => {
  assert.deepEqual(homeView(OPEN, UNCHANGED).kinds.rows.map(({ from }) => from)[0], 'Same in year 10')
  assert.match(homeView(OPEN, UNCHANGED).kinds.rows[1].from, /^Year \d+$/)
  assert.equal(homeView(ALL, UNCHANGED).kinds.rows[0].from, 'Year 8')
})

test('the rent that is worked out follows the years and every other value, and a bar is compared at the one of now', () => {
  for (const [id, value] of [['b:years', 17], ['b:home_prices', 3.5], ['b:upkeep', 2]] as const) assert.ok(Math.abs(same(OPEN, changed(OPEN, UNCHANGED, id, value))) < 1e-3, id)
  const ends = rowIn(OPEN, UNCHANGED, 'b:home_prices').ends!
  assert.ok(ends[0].result! < -1000 && ends[1].result! > 1000)
  // The same amount of rent is less of a dearer home.
  const price = rowIn(OPEN, UNCHANGED, 'b:price').ends!
  assert.ok(price[0].result! > 1000 && price[1].result! < -1000)
})

test('a rent that the reader writes is what all is compared with, and the equal one stays', () => {
  const mine = changed(OPEN, UNCHANGED, 'b:rent', 4), view = homeView(OPEN, mine), row = rowIn(OPEN, mine, 'b:rent')
  assert.equal(view.rentIs, 'given')
  assert.equal(view.today.headline, 'The owner has more from year 8')
  assert.equal(stat(view.today.stats, /Rent at which both/), '€788 a month')
  assert.doesNotMatch(view.moves.about + view.first.about, /at which both/)
  assert.deepEqual([row.text, row.ends!.map(({ text }) => text)], ['€867', ['€693', '€1,040']])
  assert.deepEqual(seen(homeView(OPEN, changed(OPEN, mine, 'b:rent', null))), seen(homeView(OPEN, UNCHANGED)))
  // A price that comes after a rent in money keeps the rent; one without a rent has none to keep.
  assert.deepEqual(Object.keys(changed(OPEN, UNCHANGED, 'b:price', 300_000).set), ['b:price', 'b:building_fees'])
})

test('where no rent makes both the same, nothing is drawn until the reader writes one', () => {
  const none = changed(OPEN, UNCHANGED, 'b:invests_difference', 0), view = homeView(OPEN, none)
  assert.equal(view.rentIs, 'missing')
  assert.equal(view.moves.base, null)
  assert.ok(view.moves.groups.every(({ rows }) => rows.every(({ ends }) => ends === null)))
  assert.equal(homeView(OPEN, changed(OPEN, none, 'b:rent', 4)).rentIs, 'given')
})

test('the past waits for a rent of the reader, and never takes the one worked out', () => {
  assert.equal(pastView(OPEN, UNCHANGED, 10, null), null)
  assert.equal(noPast(OPEN, true), null)
  assert.ok(pastView(OPEN, changed(OPEN, UNCHANGED, 'b:rent', 4), 10, null))
})

test('without a past, why, and since when there are prices', () => {
  assert.equal(pastView(RENTLESS, UNCHANGED, 10, null), null)
  assert.deepEqual(noPast(RENTLESS, true), { reason: 'No rents for Qa Asked Homes', also: 'Home prices from 1992' })
  assert.deepEqual(noPast({ ...RENTLESS, prices: null, past: { missing: 'too_short' } }, true), { reason: 'Fewer than five years with every figure', also: null })
  assert.equal(noPast(ALL, true), null)
})

test('the place of a late answer is worked out as any other', () => {
  const { today, first } = homeView(ROOM_HOMES, UNCHANGED)
  assert.equal(today.said.length, 4)
  assert.deepEqual([today.stats.length, first.stats.length, first.taken.length], [5, 4, 6])
})

/* ---------- What is said and counted ---------- */

test('of an owner who never has more, the sentence says never', () => {
  const at = (...values: [string, number][]) => homeView(ALL, values.reduce((all, [id, value]) => changed(ALL, all, id, value), UNCHANGED)).today.said.find((line) => line.startsWith('At '))
  assert.equal(at(['b:loan_rate', 13], ['i:government_bonds', 12]), 'At 4% or 0% a year, the owner never has more in 30 years.')
  assert.equal(at(['b:upkeep', 1.6]), 'At 4% a year, the owner has more from year 4. At 0%, never in 30 years.')
})

test('without a price, a difference is a part of the price and not of what the other has', () => {
  const open = homeView(BARE, UNCHANGED), lines = [...open.today.said.filter((line) => /^(Worst|Best)/.test(line)), open.moves.now]
  assert.equal(lines.length, 3)
  for (const line of lines) assert.match(line, /has [\d.]+% of the price more\.?$/)
  assert.doesNotMatch(homeView(ALL, UNCHANGED).moves.now, /of the price/)
})

test('the past says that the money of the renter is in bonds, whatever the reader chose', () => {
  const shares = investedIn(ALL, UNCHANGED, 'shares', 6)!
  for (const costs of [ALL, BARE]) for (const changes of [UNCHANGED, shares]) {
    const { note, one } = pastView(costs, changes, 10, null)!
    assert.match(note, /The renter’s money is in ten-year government bonds of the year of buying, whatever return is chosen above\./)
    assert.match(one.stats.find(({ label }) => /^Renter/.test(label))!.note!, /in government bonds$/)
  }
  assert.match(pastView(ALL, UNCHANGED, 20, null)!.note, /of the year of buying, and then in those of ten years later,/)
  assert.deepEqual(pastView(ALL, shares, 10, null)!.items, pastView(ALL, UNCHANGED, 10, null)!.items)
})

test('a year of buying without a yearly inflation is named, as it has no mark for another reason', () => {
  const past = ALL.past as Extract<HomeCosts['past'], { years: unknown }>, without = (...gone: number[]) => pastView({ ...ALL, past: { ...past, years: past.years.map((one) => (gone.includes(one.year) ? { ...one, highInflation: null } : one)) } }, UNCHANGED, 10, null)!.note
  assert.match(without(1990, 1991, 2003), /No yearly inflation for 1990 to 1991 and 2003\./)
  // 1980 and 2020 are no years of buying here.
  for (const note of [without(), without(1980, 2020)]) assert.doesNotMatch(note, /No yearly inflation/)
})

test('the years with a mark of high inflation are said, also one whose home cannot be worked out', () => {
  const past = ALL.past as Extract<HomeCosts['past'], { years: unknown }>, marked = (...high: number[]) => pastView({ ...ALL, past: { ...past, years: past.years.map((one) => ({ ...one, highInflation: high.includes(one.year) })), holds: past.holds.map((hold) => ({ ...hold, bought: hold.bought.filter((year) => year !== 2005) })) } }, UNCHANGED, 10, null)!
  assert.equal(marked(1990, 1991, 2003).highIn, '1990 to 1991 and 2003')
  assert.equal(marked().highIn, null)
  const gap = marked(2005)
  assert.deepEqual([gap.highIn, gap.items.filter(({ high }) => high)], ['2005', [gap.items.find(({ year }) => year === 2005)]])
  assert.equal(gap.items.find(({ year }) => year === 2005)!.difference, null)
})

test('years and rooms are whole, and a value stays within what it can be', () => {
  const row = (id: string) => rowIn(ALL, changed(ALL, UNCHANGED, 'l:let_by_room', 1), id)
  assert.deepEqual([settled(row('b:years'), 7.6), settled(row('b:years'), 0.2), settled(row('b:years'), 99), settled(row('b:loan_years'), 12.4), settled(row('l:rooms'), 2.5), settled(row('r:empty_months'), 1.5), settled(row('b:loan_rate'), 3.12)], [8, 1, 30, 12, 3, 1.5, 3.12])
})

test('both chapters are given one view', () => {
  assert.equal(sharedView(ALL, UNCHANGED), sharedView(ALL, UNCHANGED))
  const later = changed(ALL, UNCHANGED, 'b:years', 12)
  assert.equal(sharedView(ALL, later).today.years, 12)
  assert.equal(sharedView(ALL, UNCHANGED).today.years, 10)
})

test('where a figure leaves no yearly rate, its row says so in the place of the bar', () => {
  // Prices that fall 10% a year leave nothing of a fifth of the price, and something of all of it.
  const falling = changed(ALL, UNCHANGED, 'b:home_prices', -10), own = rowIn(ALL, falling, 'l:own_money')
  assert.equal(own.ends![0].result, null)
  assert.match(own.unsaid!, /^20%: all lost, 100%: −\d+\.\d%$/)
  assert.match(rowIn(ALL, falling, 'l:tax_on_rent').unsaid!, /^0% or 40%: all lost$/)
  assert.equal(rowIn(ALL, UNCHANGED, 'l:own_money').unsaid, null)
})

/** A country of a few years, whose letting can be worked out by hand: no costs, half of the price borrowed, sold after a year. */
const byHand = (years: readonly { price: number; rent: number; loanRate: number; bondYield?: number }[], held = 1): [HomeCosts, HomeChanges] => {
  const each = years.map((one, at) => ({ year: 2000 + at, bondYield: 0.05, highInflation: null, noLoanRate: null, ...one })), bought = each.slice(0, each.length - held).map(({ year }) => year)
  const costs = { ...ALL, past: { withLoan: true, loans: [{ kind: 'existing', from: 2000, to: 2000 + years.length - 1 }], breaks: { loans: [], rents: [], prices: [], bonds: [] }, now: { price: 100, rent: 100, priceDate: '2026-Q2', rentDate: '2026-Q2' }, years: each, holds: [{ years: held, separate: 1, bought, inFull: { separate: 1, bought } }] } } as HomeCosts
  const nothing = ['b:upkeep', 'b:insurance', 'b:yearly_tax', 'b:building_fees', 'b:cost_of_selling', 'l:cost_of_buying', 'l:empty_months', 'l:management', 'l:tax_on_rent', 'l:tax_on_gain'].reduce((all, id) => changed(costs, all, id, 0), UNCHANGED)
  return [costs, changed(costs, nothing, 'l:own_money', 50)]
}

test('the past of letting: each year’s rate, the best, the worst, those with a loss and those that beat bonds', () => {
  // A loan at 0% gives back what it lent, so twice the price's own rate is earned on half the price.
  const free = { loanRate: 0 }, [costs, changes] = byHand([{ price: 100, rent: 100, ...free }, { price: 110, rent: 100, ...free }, { price: 99, rent: 110, ...free }, { price: 99, rent: 110, loanRate: 0.2 }, { price: 99, rent: 110, ...free }, { price: 693, rent: 110, ...free }, { price: 277.2, rent: 110, ...free }])
  const { items, stats, headline } = letPastView(costs, changes, 1)!, rounded = (value: number | null) => (value === null ? null : Number(value.toFixed(3)))
  assert.deepEqual(items.map(({ without }) => rounded(without)), [14, -6.364, 4.444, 4.444, 604.444, -59.365])
  assert.deepEqual([0, 1, 2, 4, 5].map((at) => rounded(items[at].loan)), [28, -12.727, 8.889, 1208.889, null])
  assert.ok(items[3].loan! < 0)
  assert.equal(items[5].none, 'All lost')
  assert.equal(headline, 'With a loan, letting returned more than bonds in 3 of 6 years')
  assert.deepEqual(stats.map(({ value, note }) => [value, note]), [['2004', '1,208.9% a year with the loan, 604.4% without'], ['2005', 'Less than nothing with the loan, −59.4% without'], ['3 of 6', 'With the loan. Without it, 2']])
})

test('a past year without a single rate is neither the best, nor the worst, nor one that beat bonds', () => {
  // A very high rent in the first year, and a home that is sold for less than its loan after the second.
  const free = { loanRate: 0 }, [costs, changes] = byHand([{ price: 100, rent: 1000, ...free }, { price: 20, rent: 25, ...free }, { price: 20, rent: 25, ...free }, { price: 24, rent: 25, ...free }], 2)
  const { items, stats, headline } = letPastView(costs, changes, 2)!
  assert.deepEqual([items[0].loan, items[0].none], [null, 'No single yearly rate'])
  assert.ok(items[1].loan! > 5)
  assert.equal(headline, 'With a loan, letting returned more than bonds in 1 of 2 years')
  assert.deepEqual(stats.slice(0, 2).map(({ value }) => value), ['2001', '2001'])
})

test('bonds over twenty years are of both yields, and letting without a loan rate puts in the whole price', () => {
  const [costs, changes] = byHand(Array.from({ length: 21 }, (_, at) => ({ price: 100, rent: 100, loanRate: 0, bondYield: at < 10 ? 0.05 : 0.01 })), 20)
  assert.ok(Math.abs(letPastView(costs, changes, 20)!.items[0].bonds - (Math.sqrt(1.05 * 1.01) - 1) * 100) < 1e-9)
  assert.equal(homeView(BARE, UNCHANGED).first.stats.find(({ label }) => label === 'Return on own money')!.note, '105.0% of the price put in, sold after 10 years')
})

test('after costs is over what the home and its buying cost', () => {
  // 4% less a month is 3.667%, less upkeep 1%, insurance 0.2% and yearly tax 0.3%: 2.167% of the price.
  assert.equal(stat(homeView(ALL, UNCHANGED).first.stats, /^After costs/), '2.1%')
  assert.equal(stat(homeView(ALL, changed(ALL, UNCHANGED, 'l:cost_of_buying', 0)).first.stats, /^After costs/), '2.2%')
  assert.equal(stat(homeView(ALL, changed(ALL, UNCHANGED, 'l:cost_of_buying', 50)).first.stats, /^After costs/), '1.4%')
})

test('a flat and a room have their own price, and a rent that is dearer for it', () => {
  assert.deepEqual(homeView(ALL, UNCHANGED).kinds.rows.map(({ price, monthly, rent }) => [price, Math.round(monthly), Number(rent.toFixed(3))]), [[260_000, 867, 4], [195_000, 737, 4.533], [117_000, 433, 4.444]])
})

test('the edges of the band, and prices that fall 2%, are what those changes give', () => {
  const at = (change: number) => homeView(ALL, changed(ALL, UNCHANGED, 'b:home_prices', change)), { today, otherPrices } = homeView(ALL, UNCHANGED), { worst, best } = ALL.prices!.changes.find(({ years }) => years === 10)!
  assert.deepEqual([today.band[10].low, today.band[10].high].map(Math.round), [at(worst.change), at(best.change)].map((view) => Math.round(view.today.owner[10])))
  assert.equal(stat(otherPrices.stats, /^Prices down 2%/), stat(at(-2).first.stats, /^Return on own money/))
})

test('a sentence is only there where it holds', () => {
  const lower = 'With a lower rent the renter has more, with a higher one the owner.', loan = /The loan keeps its first rate to the end\./
  assert.ok(homeView(OPEN, UNCHANGED).today.said.includes(lower))
  // An owner whose home gains 20% a year has more at any rent.
  const any = homeView(OPEN, changed(OPEN, UNCHANGED, 'b:home_prices', 20))
  assert.equal(any.rentIs, 'missing')
  assert.ok(!any.today.said.includes(lower))
  assert.match(homeView(ALL, UNCHANGED).today.note, loan)
  for (const view of [homeView(BARE, UNCHANGED), homeView(ALL, changed(ALL, UNCHANGED, 'b:own_money', 100))]) assert.doesNotMatch(view.today.note, loan)
})
