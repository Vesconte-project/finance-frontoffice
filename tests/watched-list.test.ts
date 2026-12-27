import assert from 'node:assert/strict'
import test from 'node:test'
import { catalogueOf } from '../lib/companies/catalogue'
import type { ChosenFigure, Slot } from '../lib/companies/choice'
import { MISSING_CODES, parseCompanyFigures, valueOf, type FigureKey } from '../lib/companies/contract'
import { FIGURE_WORDS, MISSING_WORD, whyMissing } from '../lib/companies/figures'
import { keepWork, saveRanking } from '../lib/companies/keep'
import type { Direction } from '../lib/companies/order'
import { beginChange, endChange, isComingBack, missedBy, type ListChange } from '../lib/watched/changes'
import { inRankingColours, withFigure, withoutFigure, type WatchedFigure } from '../lib/watched/figures'
import { keepWatchWork, NO_WORK, readWatchWork, type WatchWork } from '../lib/watched/keep'
import { arrange, isSameOrder, missingUnseen, nameOf, onceEach, withFigures, type ListOrder } from '../lib/watched/order'
import { keptRanking, type Ranking } from '../lib/watched/ranking'
import { alsoCounts, crowdAloud, orderAloud, ownChoice } from '../lib/watched/words'

/** Sixty invented companies in no order of theirs: some without a figure, some that share a value. */
const FIGURES = [
  { key: 'netMargin', unit: 'fraction', period: 'last-four-quarters', low: -0.2, high: 0.5 },
  { key: 'priceToEarnings', unit: 'multiple', period: 'last-12-months', low: 5, high: 80 },
  { key: 'revenueGrowth', unit: 'fraction', period: 'last-fiscal-year', low: -0.3, high: 0.6 },
]
const catalogue = catalogueOf(parseCompanyFigures({
  version: '1',
  asOf: '2026-12-18',
  figures: FIGURES,
  companies: Array.from({ length: 60 }, (_, index) => {
    const id = String(index).padStart(2, '0')
    const value = (number: number, missing: boolean) => (missing ? { value: null, reason: 'loss' } : { value: number })
    return {
      symbol: `Q${id}`,
      otherSymbols: index % 9 === 4 ? [`Q${id}.CO`] : [],
      name: `Company ${id}`,
      values: {
        netMargin: value(((index * 37) % 23) / 50 - 0.1, index % 11 === 3),
        priceToEarnings: value(6 + ((index * 17) % 29), index % 7 === 5),
        revenueGrowth: value(((index * 13) % 31) / 40 - 0.2, index % 13 === 6),
      },
    }
  }),
})!)

/** Saved in this order, the last one first. */
const SAVED = ['Q41', 'Q05', 'Q13.CO', 'FUND', 'Q30', 'Q22', 'Q03', 'Q58', 'Q19', 'Q17']
const list = withFigures(SAVED.map((ticker) => ({ ticker, name: ticker === 'FUND' ? 'A fund of invented companies' : null })), catalogue)
const tickers = (rows: readonly { ticker: string }[]) => rows.map((row) => row.ticker)

const RANKING: Ranking = [
  { key: 'netMargin', slot: 3, direction: 'high', weight: 50 },
  { key: 'priceToEarnings', slot: 1, direction: 'low', weight: 30 },
  { key: 'revenueGrowth', slot: 5, direction: 'high', weight: 20 },
]

function memory() {
  const kept = new Map<string, string>()
  return {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
    removeItem: (key: string) => void kept.delete(key),
  }
}

/** Runs with the browser's two stores in place of its own. */
function inBrowser<T>(run: (stores: { session: ReturnType<typeof memory>; local: ReturnType<typeof memory> }) => T): T {
  const stores = { session: memory(), local: memory() }
  const before = Object.getOwnPropertyDescriptor(globalThis, 'window')
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { sessionStorage: stores.session, localStorage: stores.local } })
  try {
    return run(stores)
  } finally {
    if (before) Object.defineProperty(globalThis, 'window', before)
    else Reflect.deleteProperty(globalThis, 'window')
  }
}

const chosen = (key: FigureKey, slot: Slot, direction: Direction | null, weight: number | null): ChosenFigure =>
  ({ key, slot, direction, typed: weight === null ? '' : String(weight), weight, lastWeight: weight })

/** The average of a company worked out again, company by company, with nothing of the page's own arithmetic. */
function averageAgain(symbol: string, rules: readonly { key: FigureKey; direction: Direction; weight: number }[]): number | null {
  const own = catalogue.find(symbol)
  if (!own) return null
  let [sum, weights] = [0, 0]
  for (const { key, direction, weight } of rules) {
    const value = valueOf(own, key)
    if (value === null) return null
    let [points, others] = [0, 0]
    for (const other of catalogue.companies) {
      const theirs = valueOf(other, key)
      if (other === own || theirs === null) continue
      others += 1
      points += theirs === value ? 0.5 : (theirs < value) === (direction === 'high') ? 1 : 0
    }
    sum += (100 * points * weight) / others
    weights += weight
  }
  return sum / weights
}

test('a company is found by any of its listings, and one without figures keeps its name', () => {
  assert.equal(list[2]!.company?.symbol, 'Q13')
  assert.equal(list[2]!.ticker, 'Q13.CO')
  assert.equal(list[2]!.name, 'Company 13')
  assert.deepEqual(list[3], { ticker: 'FUND', name: 'A fund of invented companies', company: null, place: null })
  assert.deepEqual(withFigures([{ ticker: 'NEW', name: null }], catalogue)[0]!.name, 'NEW')
  assert.deepEqual(['Q13.CO', 'NEW'].map((ticker) => nameOf({ ticker, name: null }, catalogue)), ['Company 13', 'NEW'])
})

test('A to Z goes by the name, and Last added leaves the list as it was saved', () => {
  assert.deepEqual(tickers(arrange(list, { by: 'name' }, null, catalogue).rows), ['FUND', 'Q03', 'Q05', 'Q13.CO', 'Q17', 'Q19', 'Q22', 'Q30', 'Q41', 'Q58'])
  assert.deepEqual(tickers(arrange(list, { by: 'added' }, null, catalogue).rows), SAVED)
  for (const by of ['name', 'added'] as const) assert.deepEqual(arrange(list, { by }, null, catalogue).missing, [])
})

test('the order of the ranking is the one the companies have among all of them', () => {
  const everyThird = catalogue.companies.filter((_, index) => index % 3 === 1).map(({ symbol }) => symbol).reverse()
  for (const saved of [SAVED, everyThird]) {
    const watched = withFigures(saved.map((ticker) => ({ ticker, name: null })), catalogue)
    const again = watched
      .map(({ ticker, name }) => ({ ticker, name, average: averageAgain(ticker, RANKING) }))
      .sort((a, b) => (a.name < b.name ? -1 : 1))
    const placed = again.filter(({ average }) => average !== null).sort((a, b) => (Math.abs(b.average! - a.average!) < 1e-9 ? 0 : b.average! - a.average!))
    const { rows, missing } = arrange(watched, { by: 'ranking' }, RANKING, catalogue)
    assert.deepEqual(tickers(rows), tickers(placed))
    assert.deepEqual(tickers(missing), tickers(again.filter(({ average }) => average === null)))
    assert.ok(rows.length > 4 && missing.length > 2)
  }
  // Among themselves the same companies stand otherwise: the order is not worked out from the list.
  const cheap = catalogue.companies.filter((company) => (valueOf(company, 'priceToEarnings') ?? 99) < 16)
  const alone = catalogueOf({ version: '1', asOf: '', figures: catalogue.figures, companies: cheap })
  const orderIn = (among: typeof catalogue) => tickers(arrange(withFigures(cheap.map(({ symbol }) => ({ ticker: symbol, name: null })), among), { by: 'ranking' }, RANKING, among).rows)
  assert.notDeepEqual(orderIn(alone), orderIn(catalogue))
})

test('one figure orders the list in one direction and in the other, and companies without it stand apart', () => {
  const by = (direction: Direction) => arrange(list, { by: 'figure', key: 'priceToEarnings', direction }, null, catalogue)
  const values = (direction: Direction) => by(direction).rows.map(({ company }) => valueOf(company!, 'priceToEarnings')!)
  assert.deepEqual(values('high'), [...values('high')].sort((a, b) => b - a))
  assert.deepEqual(values('low'), [...values('low')].sort((a, b) => a - b))
  assert.deepEqual(tickers(by('low').missing), ['FUND', 'Q05', 'Q19'])
})

test('without the figures the list still has an order', () => {
  const names = withFigures(SAVED.map((ticker) => ({ ticker, name: null })), null)
  assert.equal(arrange(names, { by: 'ranking' }, RANKING, null).rows.length, SAVED.length)
})

test('a figure of the ranking has its colour there, whenever it is chosen', () => {
  const orders: FigureKey[][] = [
    ['netMargin', 'priceToEarnings', 'revenueGrowth', 'marketCap'],
    ['marketCap', 'revenueGrowth', 'priceToEarnings', 'netMargin'],
    ['priceToEarnings', 'marketCap', 'netMargin', 'dividendYield', 'revenueGrowth'],
  ]
  for (const keys of orders) {
    const figures = keys.reduce<readonly WatchedFigure[]>((now, key) => withFigure(now, key, RANKING), [])
    for (const { key, slot } of RANKING) assert.equal(figures.find((figure) => figure.key === key)?.slot, slot, keys.join())
    assert.equal(new Set(figures.map((figure) => figure.slot)).size, keys.length, 'no two figures share a colour')
    assert.deepEqual(figures.map((figure) => figure.key), [...keys].sort())
  }
})

test('a figure outside the ranking takes a colour the ranking does not use', () => {
  assert.deepEqual(withFigure([], 'marketCap', RANKING), [{ key: 'marketCap', slot: 2 }])
  assert.deepEqual(withFigure([], 'marketCap', []), [{ key: 'marketCap', slot: 1 }])
})

test('another ranking gives its figures their new colours and nobody loses one', () => {
  const figures: WatchedFigure[] = [{ key: 'marketCap', slot: 3 }, { key: 'netMargin', slot: 1 }, { key: 'revenueGrowth', slot: 2 }]
  assert.deepEqual(inRankingColours(figures, RANKING), [{ key: 'marketCap', slot: 1 }, { key: 'netMargin', slot: 3 }, { key: 'revenueGrowth', slot: 5 }])
})

test('five figures at most, and one is never there twice', () => {
  const five = (['dividendYield', 'earningsGrowth', 'marketCap', 'netMargin', 'payoutRatio'] as const).reduce<readonly WatchedFigure[]>((now, key) => withFigure(now, key, []), [])
  assert.equal(withFigure(five, 'priceToSales', []), five)
  assert.equal(withFigure(five.slice(0, 2), 'dividendYield', []).length, 2)
  assert.equal(withoutFigure(five, 'marketCap').length, 4)
})

test('the ranking is the one in the works in this tab, else the saved one, with the colours it was kept with', () => {
  const offered = catalogue.keys
  const work = [chosen('priceToEarnings', 4, 'low', 60), chosen('revenueGrowth', 2, 'high', 40)]
  inBrowser(({ session, local }) => {
    assert.equal(keptRanking(offered), null)
    saveRanking([chosen('netMargin', 5, 'high', null)])
    assert.deepEqual(keptRanking(offered), [{ key: 'netMargin', slot: 5, direction: 'high', weight: 1 }])
    keepWork({ choice: { chosen: work, counted: ['priceToEarnings', 'revenueGrowth'] }, folded: false, open: null }, null)
    assert.deepEqual(keptRanking(offered)?.map(({ key, slot, weight }) => [key, slot, weight]), [['priceToEarnings', 4, 60], ['revenueGrowth', 2, 40]])
    // A choice that makes no order yet is not a ranking.
    keepWork({ choice: { chosen: [chosen('priceToEarnings', 4, null, null)], counted: [] }, folded: false, open: null }, null)
    assert.deepEqual(keptRanking(offered)?.map(({ key }) => key), ['netMargin'])
    // What an earlier visit stored reads the same.
    session.setItem('vesconte:companies-work', '{"chosen":[],"counted":[],"folded":false,"open":null,"place":null}')
    local.setItem('vesconte:companies-saved', '[{"key":"priceToEarnings","slot":3,"direction":"low","typed":"70","weight":70,"lastWeight":70},{"key":"netMargin","slot":1,"direction":"high","typed":"30","weight":30,"lastWeight":30}]')
    assert.deepEqual(keptRanking(offered)?.map(({ key, slot, weight }) => [key, slot, weight]), [['netMargin', 1, 30], ['priceToEarnings', 3, 70]])
    assert.equal(keptRanking(['marketCap']), null, 'a ranking whose figures are no longer offered is none')
  })
})

test('a figure of the ranking added while its weight is missing does not count yet', () => {
  inBrowser(() => {
    const choice = { chosen: [chosen('netMargin', 1, 'high', null), chosen('priceToEarnings', 2, 'low', null)], counted: ['netMargin' as const] }
    keepWork({ choice, folded: false, open: null }, null)
    assert.deepEqual(keptRanking(catalogue.keys)?.map(({ key }) => key), ['netMargin'])
  })
})

test('the tab finds again what the reader chose on the list, and never writes in the ranking', () => {
  const work: WatchWork = {
    figures: [{ key: 'netMargin', slot: 3 }],
    order: { by: 'figure', key: 'netMargin', direction: 'low' },
    open: 'Q05',
    list: { readAt: 'x', tickers: ['Q05', 'FUND'] },
  }
  inBrowser(({ session, local }) => {
    assert.deepEqual(readWatchWork(), NO_WORK)
    keepWatchWork(work)
    assert.deepEqual(readWatchWork(), work)
    assert.equal(session.getItem('vesconte:companies-work'), null)
    assert.equal(local.getItem('vesconte:companies-saved'), null)
    for (const text of ['nonsense', '7', '{"figures":[{"key":"score","slot":1},{"key":"netMargin","slot":9}],"order":{"by":"score"},"open":4,"list":{}}']) {
      session.setItem('vesconte:watchlist-work', text)
      const read = readWatchWork()
      assert.deepEqual([read.order, read.open, read.list], [{ by: 'name' }, null, null], text)
      assert.ok(!read.figures?.length)
    }
  })
  const blocked = () => {
    throw new Error('blocked')
  }
  assert.deepEqual(readWatchWork(blocked), NO_WORK)
  keepWatchWork(work, blocked)
})

/** The changes of a tab are kept for as long as it is open: each test here has a day of its own. */
const make = (act: ListChange['act'], ticker: string, at: string, wasPressedHere = false) => endChange({ act, company: { ticker, name: null } }, Date.parse(at), wasPressedHere)

test('a company removed or brought back after the page was left is so when the reader comes back', () => {
  const work: WatchWork = { figures: null, order: { by: 'added' }, open: 'Q05', list: { readAt: 'x', tickers: ['Q05', 'FUND'] } }
  const day = '2026-12-01T10:00:00Z'
  inBrowser(({ session }) => {
    make('remove', 'Q05', day)
    assert.deepEqual(readWatchWork(), NO_WORK, 'no page has kept a list')
    keepWatchWork(work)
    make('remove', 'Q05', day, true)
    assert.deepEqual(readWatchWork(), work, 'the page that is there keeps its own list')
    make('remove', 'Q05', day)
    assert.deepEqual(readWatchWork(), { ...work, open: 'FUND', list: { readAt: 'x', tickers: ['FUND'] } })
    make('save', 'Q05', day)
    assert.deepEqual(readWatchWork().list?.tickers, ['Q05', 'FUND'])
    make('save', 'Q05', day)
    assert.deepEqual(readWatchWork().list?.tickers, ['Q05', 'FUND'], 'never twice')
    // The list of a later answer, which was read before the change.
    keepWatchWork({ ...work, list: { readAt: 'later', tickers: ['Q07', 'Q05', 'FUND'] } })
    make('remove', 'Q05', day)
    assert.deepEqual(readWatchWork().list, { readAt: 'later', tickers: ['Q07', 'FUND'] })
    make('remove', 'Q05', day)
    assert.deepEqual(readWatchWork().list, { readAt: 'later', tickers: ['Q07', 'FUND'] })
    session.setItem('vesconte:watchlist-work', '{"list":{}}')
    make('remove', 'Q05', day)
    assert.equal(session.getItem('vesconte:watchlist-work'), '{"list":{}}')
  })
})

test('a list misses the last change of each company made after it was read, whatever was pressed since', () => {
  const at = (time: string) => `2026-12-02T${time}:00.000Z`
  const missed = (time: string) => missedBy(at(time)).map(({ act, company }) => `${act} ${company.ticker}`)
  make('remove', 'Q05', at('10:00'))
  make('remove', 'Q07', at('10:10'))
  const refused: ListChange = { act: 'remove', company: { ticker: 'Q05', name: null } }
  beginChange(refused)
  assert.deepEqual(missed('09:00'), ['remove Q05', 'remove Q07'])
  endChange(refused, null)
  assert.deepEqual(missed('09:00'), ['remove Q05', 'remove Q07'])
  assert.deepEqual(missed('10:00'), ['remove Q07'], 'a list read then has it')
  assert.ok(!isComingBack(at('09:00')))
  // The same company again: its last change is the one that counts, by the time it was made and not by when that was heard.
  make('save', 'Q05', at('10:20'))
  make('remove', 'Q05', at('10:15'))
  assert.deepEqual(missed('09:00'), ['remove Q07', 'save Q05'])
  assert.ok(isComingBack(at('10:15')))
  assert.ok(!isComingBack(at('10:20')))
  // One that is on its way, whatever the time.
  const saving: ListChange = { act: 'save', company: { ticker: 'Q09', name: null } }
  beginChange(saving)
  assert.ok(isComingBack(at('11:00')))
  endChange(saving, null)
  assert.ok(!isComingBack(at('11:00')))
})

test('two orders are the same only with the same figure and direction', () => {
  const low: ListOrder = { by: 'figure', key: 'netMargin', direction: 'low' }
  assert.ok(isSameOrder(low, { ...low }))
  assert.ok(!isSameOrder(low, { ...low, direction: 'high' }))
  assert.ok(!isSameOrder(low, { by: 'ranking' }))
  assert.ok(isSameOrder({ by: 'name' }, { by: 'name' }))
})

test('a figure the ranking counts and the list does not show is named in the row that misses it', () => {
  const without = catalogue.find('Q05')!
  const shown: WatchedFigure[] = [{ key: 'netMargin', slot: 3 }]
  assert.deepEqual(missingUnseen(without, { by: 'ranking' }, RANKING, shown), ['priceToEarnings'])
  assert.deepEqual(missingUnseen(without, { by: 'ranking' }, RANKING, [...shown, { key: 'priceToEarnings', slot: 1 }]), [])
  assert.deepEqual(missingUnseen(without, { by: 'name' }, RANKING, shown), [])
  assert.deepEqual(missingUnseen(null, { by: 'ranking' }, RANKING, shown), [])
  assert.equal(alsoCounts(RANKING, shown), 'Also counts P/E 30%, Revenue growth 20%')
  assert.equal(alsoCounts(RANKING, RANKING), null)
})

test('every reason a figure can be missing has a short word and a sentence', () => {
  for (const code of MISSING_CODES) {
    assert.ok(MISSING_WORD[code].length > 0 && MISSING_WORD[code].split(' ').length <= 3, code)
    assert.ok(whyMissing('netMargin', code).length > MISSING_WORD[code].length)
    assert.doesNotMatch(MISSING_WORD[code], /^[—–-]?$|^0/)
  }
})

test('what is heard of a dividend of zero is its words, and the middle of the crowd stays a number', () => {
  const paying = catalogueOf(parseCompanyFigures({
    version: '1',
    asOf: '2026-12-18',
    figures: [{ key: 'dividendYield', unit: 'fraction', period: 'last-12-months', low: 0, high: 0.05 }],
    companies: [0, 0, 0, 0.02, 0.032].map((value, index) => ({ symbol: `Q${index}`, otherSymbols: [], name: `Company ${index}`, values: { dividendYield: { value } } })),
  })!)
  const heard = (...saved: string[]) => crowdAloud(paying, 'dividendYield', withFigures(saved.map((ticker) => ({ ticker, name: null })), paying))
  assert.equal(heard('Q0'), 'Dividend yield, 5 companies, middle 0%. Yours No dividend in the last year, Company 0')
  assert.equal(heard('Q4', 'Q0', 'Q1'), 'Dividend yield, 5 companies, middle 0%. Yours from No dividend in the last year, Company 0 and 1 more, to 3.2%, Company 4')
})

test('what is heard names the order and the reader’s companies, and never a better side', () => {
  assert.equal(orderAloud({ by: 'figure', key: 'priceToEarnings', direction: 'low' }), 'P/E, lower first')
  assert.equal(orderAloud({ by: 'added' }), 'Last added first')
  assert.equal(ownChoice(0, { by: 'name' }), null)
  assert.equal(ownChoice(2, { by: 'added' }), 'You chose the figures.')
  assert.equal(ownChoice(2, { by: 'ranking' }), 'You chose the figures and the order.')
  const aloud = crowdAloud(catalogue, 'netMargin', list)
  assert.match(aloud, /^Net margin, 54 companies, middle [−\d.]+%\. Yours from .+, Company \d\d( and \d more)?, to .+, Company \d\d( and \d more)?$/)
  assert.equal(crowdAloud(catalogue, 'netMargin', [list[3]!]).split('. ')[1], 'None of yours has this figure')
  // Saved by two of its listings, it is one company of the crowd.
  const twice = withFigures([{ ticker: 'Q13.CO', name: 'Company 13' }, { ticker: 'Q13', name: 'Company 13' }], catalogue)
  assert.deepEqual(onceEach(twice), [twice[0]])
  assert.equal(crowdAloud(catalogue, 'netMargin', twice), crowdAloud(catalogue, 'netMargin', [twice[0]!]))
  const words = [aloud, ...Object.values(FIGURE_WORDS).map(({ name }) => name)].join(' ')
  assert.doesNotMatch(words, /better|worse|best|worst|strong|weak|score/i)
})
