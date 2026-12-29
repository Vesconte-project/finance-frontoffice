import { formatCompactMoney, formatMoney } from '../../currency'
import { dividendText } from '../../dividend'
import { PICK_READING_CONTENT, PICK_READING_KEYS, type PickReadingKey } from '../../picks-content'
import type { BoardRow } from '../../ranking-board'
import type { CompanyStanding, RankingCompany } from '../../ranking-company'
import { RANKED_ROWS } from '../ranked'
import type { Connection } from '../view'
import { seedOf } from './companies'
import { seeded } from './seed'
import { round } from './sums'

/** Made-up places in the site's three rankings, for the companies of one page. */
export type RankedCompanies = { rows: Record<PickReadingKey, readonly BoardRow[]>; companies: Readonly<Record<string, RankingCompany>>; /** The company each ranking opens on. */ first: Readonly<Record<PickReadingKey, string>> }

export type Ranked = { symbol: string; name: string; currency: string; /** What a share price of €1, or of ¥100, is in `currency`. */ rate: number; value: number; dividendYield: number; line: NonNullable<Connection['mini']>; change: number }

/** How many companies each ranking holds, as on the Rankings page. */
const HOLDS: Record<PickReadingKey, number> = { longTerm: 604, income: 293, shortTerm: 604 }

export function rankedCompanies(items: readonly Ranked[]): RankedCompanies {
  const scored = items.map((item) => {
    const random = seeded(seedOf(item.symbol))
    const parts = (reading: PickReadingKey) => PICK_READING_CONTENT[reading].measures.map((_, index) => Math.round(reading === 'income' && index === 0 ? Math.min(96, 28 + item.dividendYield * 9) : 34 + random() * 58))
    return { item, random, by: Object.fromEntries(PICK_READING_KEYS.map((reading) => [reading, parts(reading)])) as Record<PickReadingKey, number[]> }
  })
  const scoreOf = (reading: PickReadingKey, parts: readonly number[]) => {
    const weights = PICK_READING_CONTENT[reading].measures.map((measure) => (measure.weight ? Number.parseFloat(measure.weight) / 100 : 1 / 3))
    return Math.round(parts.reduce((sum, part, index) => sum + part * weights[index], 0))
  }
  // Only a company that pays has a place among the payers.
  const has = (reading: PickReadingKey, item: Ranked) => reading !== 'income' || item.dividendYield > 0
  const place = (reading: PickReadingKey, parts: readonly number[]) => Math.max(1, Math.round(HOLDS[reading] * ((96 - scoreOf(reading, parts)) / 70)))
  const listOf = (reading: PickReadingKey): BoardRow[] => scored.filter(({ item }) => has(reading, item)).map(({ item, by }) => ({ symbol: item.symbol, name: item.name, score: scoreOf(reading, by[reading]), parts: by[reading] })).sort((a, b) => b.score - a.score || a.symbol.localeCompare(b.symbol))
  const rows: RankedCompanies['rows'] = { longTerm: listOf('longTerm'), income: listOf('income'), shortTerm: listOf('shortTerm') }
  const companies = Object.fromEntries(scored.map(({ item, random, by }): [string, RankingCompany] => [item.symbol, {
    symbol: item.symbol, name: item.name, price: formatMoney(round((6 + random() * 44) * item.rate), item.currency), listingMark: null, line: item.line.map((value) => value ?? 0), change: { percent: Math.round(item.change), span: '1Y' },
    standings: Object.fromEntries(PICK_READING_KEYS.map((reading): [string, CompanyStanding] => [reading, has(reading, item) ? { status: 'ranked', position: place(reading, by[reading]), universeSize: HOLDS[reading] } : { status: 'absent', reason: 'Pays no dividend' }])) as Record<PickReadingKey, CompanyStanding>,
    marketCap: formatCompactMoney(item.value, item.currency), trailingPe: (8 + random() * 16).toFixed(1), dividend: dividendText(item.dividendYield, (value) => `${value.toFixed(2)}%`),
  }]))
  // Never the top of a list, which would read as "buy this one" (FV-96): the largest of the others it shows.
  const worth = new Map(items.map((item) => [item.symbol, item.value]))
  const opens = (reading: PickReadingKey) => rows[reading].slice(1, RANKED_ROWS).reduce((most, row) => (worth.get(row.symbol)! > worth.get(most.symbol)! ? row : most)).symbol
  return { rows, companies, first: { longTerm: opens('longTerm'), income: opens('income'), shortTerm: opens('shortTerm') } }
}
