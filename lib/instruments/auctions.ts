import type { Answer } from './answer'
import type { EventRow, InstrumentEvents } from './events'
import { formatInstrumentValue, formatSignedInstrumentValue } from './format'
import type { InstrumentDate } from './view'
import { onDay, type When } from '../when'

/**
 * The auctions at which a government sells its bonds: what was sold, what the buyers accepted, how much they bid and who they were.
 * Every word about an auction stands here; `auctions-reader.ts` knows how the backend speaks of them.
 */

export type Pays = 'fixed' | 'inflation_linked' | 'floating'
export type Buyers = { dealers: number; direct: number; indirect: number }
export type Auction = {
  date: InstrumentDate
  /** `tentative` can still move; `withdrawn` left the calendar; `unknown` is a word of the backend that the site does not have yet. */
  state: 'tentative' | 'scheduled' | 'held' | 'cancelled' | 'withdrawn' | 'unknown'
  /** When bidding closes. */
  when: When
  /** Still to come, or called off on a day that is not over. */
  coming: boolean
  /** Null for a way that the site has no words for: its rate is then not read either. */
  pays: Pays | null
  /** Of the bond when it was new. Null, as the amounts and the money, where the source does not say. */
  months: number | null
  currency: string | null
  offered: number | null
  /** What the buyers accepted: a yield, one above inflation, or a margin over a short rate, as `pays` says. */
  rate: number | null
  /** What was bid for each unit of money sold. */
  cover: number | null
  /** Fractions of what was sold by bidding. */
  buyers: Buyers | null
  /** The same as `cover`, in the middle of the last auctions like it. */
  usual: { cover: number; auctions: number } | null
}

const PAYS: Record<Pays, { note: string | null; rate: string; write: (value: number) => string }> = {
  fixed: { note: null, rate: 'highest yield', write: (value) => formatInstrumentValue(value, { kind: 'percent', decimals: 3 }) },
  inflation_linked: { note: 'Pays above inflation', rate: 'yield above inflation', write: (value) => formatInstrumentValue(value, { kind: 'percent', decimals: 3 }) },
  floating: { note: 'Pays a floating rate', rate: 'over a short rate', write: (value) => formatSignedInstrumentValue(value, { kind: 'points', decimals: 3 }) },
}
/** Some terms are no whole number of years: `29-year 9-month`. */
const termOf = (months: number) => [[Math.floor(months / 12), 'year'], [months % 12, 'month']].flatMap(([many, unit]) => (many ? [`${many}-${unit}`] : [])).join(' ')
const called = ({ months }: Pick<Auction, 'months'>) => (months ? `${termOf(months)} bond auction` : 'Bond auction')

const BUYERS: readonly (readonly [keyof Buyers, string])[] = [
  ['indirect', 'through others, foreign central banks among them'], ['direct', 'bidding for themselves'], ['dealers', 'banks that must bid'],
]
/** The shares in tenths of a percent, as they are written: what rounding leaves over goes to those it cut the most, so that they add up. */
function sharesOf(buyers: Buyers): Map<keyof Buyers, number> {
  const total = BUYERS.reduce((sum, [key]) => sum + buyers[key], 0), exact = BUYERS.map(([key]) => ({ key, tenths: (buyers[key] / total) * 1000 }))
  const left = 1000 - exact.reduce((sum, { tenths }) => sum + Math.floor(tenths), 0), first = [...exact].sort((one, other) => (other.tenths % 1) - (one.tenths % 1)).slice(0, left)
  return new Map(exact.map((one) => [one.key, (Math.floor(one.tenths) + (first.includes(one) ? 1 : 0)) / 10]))
}

const money = (value: number, currency: string | null, decimals = 2) => formatInstrumentValue(value, currency ? { kind: 'money', currency, decimals } : { kind: 'index', decimals })

const isOff = (state: Auction['state']) => state === 'cancelled' || state === 'withdrawn'

export function auctionRow(auction: Auction, key: string): EventRow {
  const { date, state, when, coming, pays, currency, offered, rate, cover, buyers, usual } = auction, way = pays && PAYS[pays], off = isOff(state), shares = buyers && sharesOf(buyers)
  const facts = [way?.note, state === 'cancelled' && !when.plan?.off ? 'called off' : null, coming && !off && offered !== null && currency ? `${formatInstrumentValue(offered, { kind: 'money-compact', currency })} offered` : null].filter(Boolean).join(', ')
  return {
    key, date, kind: 'auction', when, coming, href: null, name: called(auction),
    note: facts ? `${facts[0].toUpperCase()}${facts.slice(1)}` : null,
    // Bidding closed, and nobody here can tell whether its result is out.
    figure: way && rate !== null ? { text: way.write(rate), small: way.rate } : coming || off ? null : { missing: state === 'scheduled' || state === 'tentative' ? 'Not available' : 'Not known' },
    ...(off ? { none: 'Not held' } : {}),
    ...(cover === null ? {} : { also: [`${money(cover, currency)} bid for each ${money(1, currency, 0)}${usual ? `, usually ${money(usual.cover, currency)}` : ''}`] }),
    ...(shares ? { more: { ask: 'Buyers', lead: 'Of what was sold by bidding', lines: BUYERS.map(([who, words]) => ({ key: who, figure: formatInstrumentValue(shares.get(who)!, { kind: 'percent' }), words })) } } : {}),
  }
}

/** What stands over a day of the daily chart: the auctions that it had. */
export const auctionMarks = ({ auctions }: Pick<InstrumentEvents, 'auctions'>, day: InstrumentDate) => auctions.flatMap((auction) => {
  if (auction.date !== day || isOff(auction.state)) return []
  const note = auction.pays && PAYS[auction.pays].note
  return [`${called(auction)}${note ? `, ${note.toLowerCase()}` : ''}`]
})

/** The next one that is announced for the bonds whose yield the page shows, by its maturity (`10y`): those that pay a fixed rate. */
export function nextAuction(events: InstrumentEvents | null, line: string): { label: string; date: InstrumentDate } | null {
  const next = events?.auctions.find(({ coming, state, pays, months }) => coming && state === 'scheduled' && pays === 'fixed' && months === Number.parseInt(line) * 12)
  return next?.months ? { label: `${termOf(next.months)} auction`, date: next.date } : null
}

const ofAuctions = ({ of }: InstrumentEvents) => of.find(({ kind }) => kind === 'auction')
const isHeld = (events: InstrumentEvents) => { const missing = ofAuctions(events)?.missing; return missing === null || missing === 'no_calendar' }
/** The auctions of an answer, where the bonds have any. */
export const auctionsIn = (came: Answer<InstrumentEvents | null> | null): InstrumentEvents | null => (came?.state === 'ready' && came.data && isHeld(came.data) ? came.data : null)

/**
 * One list of the two answers of a block: `events`, and the auctions, which the backend sends only when they are asked for by name.
 * `lacks` says that they are missing, where a reader would else believe that there was none: in the words of `failed` when their answer did not come.
 */
export function withAuctions(events: InstrumentEvents, came: Answer<InstrumentEvents | null>, failed: string): { events: InstrumentEvents; lacks: readonly string[] } {
  if (came.state !== 'ready') return { events, lacks: [failed] }
  const sold = auctionsIn(came), missing = came.data && ofAuctions(came.data)?.missing
  if (!sold) return { events, lacks: missing === 'not_collected' ? ['Auctions are not listed yet.'] : [] }
  const rows = [...events.rows, ...sold.rows].sort((one, other) => (one.date < other.date ? -1 : one.date > other.date ? 1 : 0))
  return { events: { ...events, rows, of: [...events.of, ...sold.of], auctions: sold.auctions }, lacks: [] }
}

/** What a reader has to know of the auctions that are shown. */
export function auctionNotes({ auctions, of }: Pick<InstrumentEvents, 'auctions' | 'of'>, shown: readonly EventRow[]): string[] {
  const rows = shown.filter(({ kind }) => kind === 'auction')
  if (!rows.length) return []
  const days = new Set(rows.map(({ date }) => date)), counts = auctions.flatMap(({ date, cover, usual }) => (days.has(date) && cover !== null && usual ? [usual.auctions] : [])), least = Math.min(...counts), most = Math.max(...counts)
  return [
    ...(counts.length ? [`“Usually” is the middle of the last ${least === most ? most : `${least} to ${most}`} auctions of the same length and kind.`] : []),
    ...(rows.some(({ when }) => when.hour && when.state !== null && when.state !== 'due') ? ['The hour of an auction is when bidding closes.'] : []),
    ...(of.some(({ kind, bills }) => kind === 'auction' && bills) ? ['Bonds repaid within a year are left out.'] : []),
  ]
}

/** What is not known of the auctions of a month (`2026-12`) that is not over. */
export function auctionsLeft(events: InstrumentEvents, month: string): string[] {
  const { today, rows } = events, own = ofAuctions(events)
  if (!own || month < today.slice(0, 7)) return []
  if (own.missing === 'no_calendar') return ['Auctions to come are not known.']
  return rows.some(({ kind, date }) => kind === 'auction' && date.startsWith(month)) ? [] : ['Auctions are announced about a week before.']
}

const HELD: Auction = { date: '2026-05-28', state: 'held', when: { ...onDay('2026-05-28'), hour: '13:00', hourIs: 'exact', timezone: 'America/New_York' }, coming: false, pays: 'fixed', months: 120, currency: 'USD', offered: null, rate: 5, cover: 2.5, buyers: { dealers: 0.1, direct: 0.2, indirect: 0.7 }, usual: { cover: 2.5, auctions: 6 } }
const SOLD = [HELD, HELD, HELD, HELD, HELD, HELD]
const PLAIN = { date: HELD.date, when: HELD.when, coming: false, href: null }, TIED = { called: null, missing: null, silence: false, recounted: false } as const
/**
 * The longest month with auctions as a list opens on it, for the room of one on its way. Nobody sees or reads it. It opens as the fullest months do, on a report and
 * three auctions of a fixed rate, and each column has the longest words that these have there: a column takes its width from its own words and leaves the rest to the
 * others, so that a shorter one here would let the names wrap later than those that come. The rest stays closed, and gives the button and every note of a usual month.
 */
export const LIKE_A_MONTH: InstrumentEvents = {
  rows: [
    { ...PLAIN, key: 'report', kind: 'release', when: { ...HELD.when, hourIs: 'usual' }, name: 'US industrial production', note: 'May 2026, early estimate', figure: { text: '5.0%', small: 'as it stands today', late: true } },
    ...SOLD.map((one, index) => auctionRow(one, String(index))),
    { ...PLAIN, key: 'meeting', kind: 'meeting', name: 'Federal Reserve meeting', note: 'Unchanged', figure: { text: '5.0%', small: null }, decided: { rate: 'Federal Reserve policy rate, middle of the target range', inForce: [] } },
  ],
  of: [{ ...TIED, kind: 'release', name: 'US industrial production', from: HELD.date, bills: false }, { ...TIED, kind: 'auction', name: 'US government bond yields', from: HELD.date, bills: true }],
  meetings: [], auctions: SOLD, changes: [], rate: null, more: false, on: null, today: HELD.date, readAt: 0, sources: [],
}
