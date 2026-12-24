import { ModelLabError } from '../contract'
import type { CapabilityAvailability } from '../capabilities'
import type { UniverseRule } from '../read-models'
import { MEMBERS_TODAY_LIMIT, TEST_PERIOD_LIMIT, parseUniverseResolution, type UniverseResolution } from '../universes'
import { hash, hex, rng } from './random'

/*
 * The platform's coverage as the fixture universe resolver sees it: 686 symbols, 125 of them
 * outside the US (round-3 design data `shared.COVERAGE`; 686 is from a repository document, not a
 * live count). Sectors, countries and market values are synthetic: well-known names keep their
 * public sector and country so a reviewer recognises the top of a list, and every other symbol is
 * generated from a seed. Nothing here is market data. ETFs are typed by hand, never GLD
 * (N-decisions §2: its presence in the research data is unverified).
 */

export const COVERAGE_SYMBOLS = 686
export const COVERAGE_NON_US = 125
export const MAX_RESOLVED = 100

export const SECTORS = [
  'Technology', 'Health Care', 'Financials', 'Consumer Discretionary', 'Communication Services', 'Industrials',
  'Consumer Staples', 'Energy', 'Utilities', 'Real Estate', 'Materials',
] as const

/** Country code to name; the resolver takes either. */
export const COUNTRIES: Readonly<Record<string, string>> = {
  US: 'United States', GB: 'United Kingdom', DE: 'Germany', FR: 'France', NL: 'Netherlands', CH: 'Switzerland',
  JP: 'Japan', CA: 'Canada', ES: 'Spain', IT: 'Italy', SE: 'Sweden', PT: 'Portugal',
}

export type CoveredSymbol = Readonly<{ ticker: string; sector: string | null; country: string; etf: boolean; marketCap: number }>

type Seed = readonly [ticker: string, sector: (typeof SECTORS)[number], country?: string]

const KNOWN_US: readonly Seed[] = [
  ['AAPL', 'Technology'], ['MSFT', 'Technology'], ['NVDA', 'Technology'], ['AVGO', 'Technology'], ['ORCL', 'Technology'], ['CRM', 'Technology'],
  ['AMD', 'Technology'], ['ADBE', 'Technology'], ['INTC', 'Technology'], ['CSCO', 'Technology'], ['QCOM', 'Technology'], ['TXN', 'Technology'],
  ['AMZN', 'Consumer Discretionary'], ['TSLA', 'Consumer Discretionary'], ['HD', 'Consumer Discretionary'], ['MCD', 'Consumer Discretionary'], ['NKE', 'Consumer Discretionary'],
  ['GOOGL', 'Communication Services'], ['META', 'Communication Services'], ['NFLX', 'Communication Services'], ['DIS', 'Communication Services'], ['VZ', 'Communication Services'],
  ['JPM', 'Financials'], ['V', 'Financials'], ['MA', 'Financials'], ['BAC', 'Financials'], ['WFC', 'Financials'], ['GS', 'Financials'], ['MS', 'Financials'], ['C', 'Financials'],
  ['LLY', 'Health Care'], ['UNH', 'Health Care'], ['JNJ', 'Health Care'], ['ABBV', 'Health Care'], ['MRK', 'Health Care'], ['PFE', 'Health Care'], ['TMO', 'Health Care'],
  ['COST', 'Consumer Staples'], ['WMT', 'Consumer Staples'], ['PG', 'Consumer Staples'], ['KO', 'Consumer Staples'], ['PEP', 'Consumer Staples'],
  ['XOM', 'Energy'], ['CVX', 'Energy'], ['COP', 'Energy'],
  ['GE', 'Industrials'], ['CAT', 'Industrials'], ['UNP', 'Industrials'], ['HON', 'Industrials'], ['BA', 'Industrials'],
  ['NEE', 'Utilities'], ['DUK', 'Utilities'], ['SO', 'Utilities'],
  ['PLD', 'Real Estate'], ['AMT', 'Real Estate'],
  ['LIN', 'Materials'], ['SHW', 'Materials'],
]
const KNOWN_ETFS = ['SPY', 'QQQ', 'IWM', 'DIA', 'XLK', 'XLF', 'XLE', 'XLV', 'XLY', 'XLP', 'XLI', 'TLT'] as const
/** Lisbon: 8 listings, inside the "6 to 9" the design data names. */
const KNOWN_PT: readonly Seed[] = [
  ['EDP.LS', 'Utilities', 'PT'], ['EDPR.LS', 'Utilities', 'PT'], ['GALP.LS', 'Energy', 'PT'], ['JMT.LS', 'Consumer Staples', 'PT'],
  ['BCP.LS', 'Financials', 'PT'], ['NOS.LS', 'Communication Services', 'PT'], ['SON.LS', 'Consumer Staples', 'PT'], ['NVG.LS', 'Materials', 'PT'],
]
/** The other non-US markets and their suffixes; their symbols are generated. */
const ABROAD: readonly (readonly [string, string, number])[] = [
  ['GB', '.L', 22], ['DE', '.DE', 18], ['FR', '.PA', 16], ['JP', '.T', 15], ['CA', '.TO', 12], ['CH', '.SW', 10],
  ['NL', '.AS', 8], ['ES', '.MC', 6], ['IT', '.MI', 5], ['SE', '.ST', 5],
]

function buildCoverage(): readonly CoveredSymbol[] {
  const r = rng(686)
  const out: CoveredSymbol[] = []
  const taken = new Set<string>()
  const add = (ticker: string, sector: string | null, country: string, etf: boolean, marketCap: number) => {
    taken.add(ticker)
    out.push({ ticker, sector, country, etf, marketCap: Math.round(marketCap) })
  }
  // Known names first, largest first (synthetic values in $bn that only keep the order plausible).
  KNOWN_US.forEach(([ticker, sector], i) => add(ticker, sector, 'US', false, 3400 * Math.pow(0.93, i)))
  KNOWN_ETFS.forEach((ticker) => add(ticker, null, 'US', true, 0))
  KNOWN_PT.forEach(([ticker, sector], i) => add(ticker, sector, 'PT', false, 18 * Math.pow(0.8, i)))
  const symbol = (suffix: string): string => {
    for (;;) {
      const letters = Array.from({ length: 3 + Math.floor(r() * 2) }, () => String.fromCharCode(65 + Math.floor(r() * 26))).join('')
      const ticker = `${letters}${suffix}`
      if (!taken.has(ticker)) return ticker
    }
  }
  const sector = () => SECTORS[Math.floor(r() * SECTORS.length)]
  for (const [country, suffix, n] of ABROAD) for (let i = 0; i < n; i++) add(symbol(suffix), sector(), country, false, 60 * Math.exp(-2.2 * r()))
  while (out.length < COVERAGE_SYMBOLS) add(symbol(''), sector(), 'US', false, 180 * Math.exp(-3 * r()))
  return out
}

let built: readonly CoveredSymbol[] | null = null
/** Built on first use, so a module that only needs the preview cookie's names builds nothing. */
export function coverage(): readonly CoveredSymbol[] {
  built ??= buildCoverage()
  return built
}

const sha = (text: string) => Array.from({ length: 8 }, (_, i) => hex(hash(`${text}:${i}`))).join('')

function country(ref: string): string {
  const code = ref.toUpperCase()
  if (COUNTRIES[code]) return code
  const byName = Object.entries(COUNTRIES).find(([, name]) => name.toLowerCase() === ref.toLowerCase())
  if (!byName) throw new ModelLabError('invalid')
  return byName[0]
}

function sectorOf(ref: string): string {
  const found = SECTORS.find((s) => s.toLowerCase() === ref.toLowerCase())
  if (!found) throw new ModelLabError('invalid')
  return found
}

const byValue = (a: CoveredSymbol, b: CoveredSymbol) => b.marketCap - a.marketCap || a.ticker.localeCompare(b.ticker)
const AVAILABLE: CapabilityAvailability = { state: 'available', reason: null, served: 'available' }

export type ResolveContext = Readonly<{
  watchlist: readonly string[]
  /** The day the rule resolves on (`YYYY-MM-DD`). */
  asOf: string
  /** The kind's availability in the fixture capabilities (whole platform: Needs a decision). */
  availability: CapabilityAvailability | null
  /**
   * finance-backend #207 (REQ-043) `resolved.dataset` and `resolved.price_spans`: `served` (a cutoff and
   * every span), `gaps` (no cutoff recorded and some days null, each with its closed reason), or
   * `absent` (a platform before #207).
   */
  dataset?: 'served' | 'gaps' | 'absent'
  /**
   * finance-backend ENG-707: the request carried the test's draft. A rule list cut to the largest
   * then names its basis (`cap_basis`, the limit's text). `thin` also leaves out, as
   * `thin_history`, the stocks this fixture marks as short of a year of prices (synthetic).
   */
  forTest?: 'full' | 'thin' | null
}>

/** The sentence finance-backend adds to the limit of a list cut by market value for one test (`CAP_TODAY`). */
export const CAP_TODAY = "The largest are chosen by today's market value, not their value when the test starts."

/** Stocks the `thin` fixture leaves out of a rule list: about one in seven, from the ticker alone. */
const thinInFixture = (ticker: string) => hash(`thin:${ticker}`) % 7 === 0

/** The fixture dataset's last day of prices: the day before the rule resolves (a cutoff can be earlier than live prices). */
function cutoffOf(asOf: string): string {
  return new Date(Date.parse(`${asOf}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10)
}

/** Each stock's first day in the fixture dataset, from its ticker: synthetic, never market data. */
function firstDayOf(ticker: string): string {
  const year = 1996 + (hash(`first:${ticker}`) % 24)
  const month = 1 + (hash(`month:${ticker}`) % 12)
  return `${year}-${String(month).padStart(2, '0')}-02`
}

/** The fixture research dataset's hash: one dataset behind every resolution and the capabilities. */
export const FIXTURE_DATASET_SHA = sha('fixture-dataset')

/**
 * The `dataset` object as `platform_datasets.dataset_facts` writes it, raw: on a resolution
 * (`resolved.dataset`) and at the top of the capabilities. `gaps`: no cutoff recorded, with its
 * reason; `absent`: a platform that does not serve it (undefined).
 */
export function fixtureDataset(asOf: string, mode: 'served' | 'gaps' | 'absent'): Record<string, unknown> | undefined {
  if (mode === 'absent') return undefined
  const cutoff = mode === 'gaps' ? null : cutoffOf(asOf)
  return { sha256: FIXTURE_DATASET_SHA, cutoff, unavailable: cutoff ? {} : { cutoff: 'cutoff_not_recorded' } }
}

/** The `dataset` and `price_spans` members as `platform_datasets.dataset_facts` writes them, raw (snake_case). */
function datasetMembers(chosen: readonly string[], asOf: string, mode: 'served' | 'gaps' | 'absent'): Record<string, unknown> {
  if (mode === 'absent') return {}
  const last = cutoffOf(asOf)
  const spans = chosen.map((ticker, k) => {
    if (mode === 'gaps' && k === 0) return { ticker, first_day: null, last_day: last, unavailable: { first_day: 'first_day_not_recorded' } }
    if (mode === 'gaps' && k === 1) return { ticker, first_day: firstDayOf(ticker), last_day: null, unavailable: { last_day: 'no_price_shard' } }
    return { ticker, first_day: firstDayOf(ticker), last_day: last, unavailable: {} }
  })
  return { dataset: fixtureDataset(asOf, mode), price_spans: spans }
}

/**
 * A rule resolved over the fixture coverage, as the backend's resolver (BE-5) answers. Every rule kind is
 * today's members ("Today's members only"); over the cap, the largest by market value stay and
 * the rest are dropped `over_cap`. Sector v1 is US-listed names only (N-decisions §2: one calendar).
 */
export function resolveFixtureUniverse(rule: UniverseRule, tickers: readonly string[] | null, context: ResolveContext): UniverseResolution {
  const all = coverage()
  const known = new Map(all.map((s) => [s.ticker, s]))
  const availability = context.availability ?? AVAILABLE
  // Built raw, in the backend's shape, and read by the same reader as a live answer.
  const done = (chosen: readonly string[], dropped: { ticker: string; reason: string }[], membership: 'chosen' | 'current', cut = false): UniverseResolution => {
    const datasetSha = FIXTURE_DATASET_SHA
    return parseUniverseResolution({
      availability: { state: availability.served, reason: availability.reason },
      resolved: {
        tickers: chosen,
        count: chosen.length,
        as_of: context.asOf,
        dataset_sha256: datasetSha,
        universe_sha256: sha(chosen.join(',')),
        membership,
        ...datasetMembers(chosen, context.asOf, context.dataset ?? 'served'),
        ...(cut ? { cap_basis: 'today' } : {}),
      },
      dropped,
      // The exact run size needs the history; the quote gives it. The meter estimates from `limits`.
      size: null,
      limit: membership !== 'current' ? null : !context.forTest ? MEMBERS_TODAY_LIMIT : cut ? { ...TEST_PERIOD_LIMIT, text: `${TEST_PERIOD_LIMIT.text} ${CAP_TODAY}` } : TEST_PERIOD_LIMIT,
    }, rule)
  }
  if (rule.kind === 'one' || rule.kind === 'list' || rule.kind === 'watchlist') {
    const asked = rule.kind === 'watchlist' ? context.watchlist : tickers ?? []
    return done(asked.filter((t) => known.has(t)), asked.filter((t) => !known.has(t)).map((ticker) => ({ ticker, reason: 'not_in_dataset' })), 'chosen')
  }
  let members: CoveredSymbol[]
  if (rule.kind === 'sector') {
    const name = sectorOf(rule.ref ?? '')
    members = all.filter((s) => !s.etf && s.country === 'US' && s.sector === name)
  } else if (rule.kind === 'country') {
    const code = country(rule.ref ?? '')
    members = all.filter((s) => !s.etf && s.country === code)
  } else if (rule.kind === 'etf') {
    members = all.filter((s) => s.etf)
  } else {
    members = [...all]
  }
  // As the backend: a thin stock leaves before the cut, so it never takes a place among the largest.
  const thin = context.forTest === 'thin' ? members.filter((s) => thinInFixture(s.ticker)) : []
  const ranked = members.filter((s) => !thin.includes(s)).sort(byValue)
  const cap = Math.min(rule.cap?.n ?? MAX_RESOLVED, MAX_RESOLVED)
  const dropped = [
    ...ranked.slice(cap).map((s) => ({ ticker: s.ticker, reason: 'over_cap' })),
    ...thin.map((s) => ({ ticker: s.ticker, reason: 'thin_history' })),
  ]
  return done(ranked.slice(0, cap).map((s) => s.ticker), dropped, 'current', Boolean(context.forTest) && ranked.length > cap)
}
