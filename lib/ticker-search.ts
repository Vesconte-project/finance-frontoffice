import type { ScreenerSignal } from './signals'
import type { Scorecard } from './scorecard-types'
import { INSTRUMENT_KINDS, type InstrumentKind } from './instruments/kinds'
import { prepareSteps, rankRows, explainRanking, type PreparedIndex, type RankOptions } from './search/rank'
import { tickerMark } from './ticker-mark'
import { tickerReadinessBadge, type TickerReadinessBadge } from './ticker-readiness'

export type SearchSignalTone = 'bullish' | 'neutral' | 'bearish'

export type TickerEntityFields = {
  entityId?: string
  lei?: string
  legalName?: string
  /* The entity's name as written for readers (entity master `display_name`),
     when the backend sends it; not sent yet (round 4 follow-up, 2026-12-02). */
  displayName?: string
  siblingSymbols?: string[]
  /* A logo stored and served by us: a path on our own origin, never a
     third-party URL (round 4 follow-up, 2026-12-02). Not sent by the backend yet. */
  logo?: string
}

/**
 * A listing has a symbol and a page under /stocks; every other kind has a slug under its own path.
 * `unclassified`: the registry does not say yet what the listing is, so no row says it either.
 */
export type ListingKind = Extract<InstrumentKind, 'company' | 'fund'> | 'unclassified'
export type OtherKind = Exclude<InstrumentKind, ListingKind>

/** What every row of the index has, whatever its kind. */
type IndexRowFields = {
  /** A listing's symbol, or `kind:slug` ("currency:euro"): only a listing has no colon. Also what the reader's recents keep. */
  id: string
  name: string
  /** What it is, in one to three words ("Country fund"), when the kind's own label says less. A company has none: its line is its venue. */
  line?: string
  aliases?: string[]
  /** How wanted the row is, 1 the most, over every kind. Absent until the backend sends it. */
  rank?: number
  /** Its page shows invented figures. The search says so, and no list that works with symbols takes it (`listingsOnly`). */
  example?: true
}

export type TickerIndexItem = IndexRowFields & TickerEntityFields & {
  kind: ListingKind
  symbol: string
  exchange: string | null
  hasSignals: boolean
  readiness: TickerReadinessBadge | null
}

export type OtherIndexItem = IndexRowFields & {
  kind: OtherKind
  /** The last segment of its page's address. */
  slug: string
  /** The code people use for it ("EUR"); null when there is none (inflation). */
  code: string | null
}

/** One row of the one index the search reads. */
export type SearchIndexItem = TickerIndexItem | OtherIndexItem

export type TickerIndexPayload = {
  version: string | null
  generatedAt: string | null
  items: SearchIndexItem[]
}

export type CachedTickerIndex = TickerIndexPayload & {
  etag: string | null
}

/**
 * Where the browser tab keeps a `CachedTickerIndex` between pages. Raise the number when the
 * rows change: a page of the previous version still open saves what it understood of the new
 * rows with their tag, and the server would answer that this copy is up to date.
 */
export const TICKER_INDEX_STORAGE_KEY = 'spy_ticker_index_v2'

export type TickerSearchResult = TickerEntityFields & {
  symbol: string
  name: string
  exchange: string | null
  hasSignals: boolean
  convictionPct: number | null
  tone: SearchSignalTone | null
  signalDate: string | null
  scorecard: Scorecard | null
  readiness: TickerReadinessBadge | null
}

/** A listing, whatever its kind: it has a symbol. */
export const isListing = (item: SearchIndexItem): item is TickerIndexItem => !item.id.includes(':')

/**
 * Only the listings of the index. The one way to read it for whoever works with
 * symbols (Model Lab, calendar, watchlist). An example fund has a page and nothing
 * behind its symbol, so it is left out too.
 */
export function listingsOnly(items: readonly SearchIndexItem[]): TickerIndexItem[] {
  return items.filter(isListing).filter((item) => item.example !== true)
}

export function normalizeTickerSearchQuery(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, ' ')
}

export function dedupeTickerSearchResults(results: TickerSearchResult[]): TickerSearchResult[] {
  const map = new Map<string, TickerSearchResult>()

  for (const result of results) {
    const symbol = result.symbol.trim().toUpperCase()
    if (!symbol || map.has(symbol)) continue
    map.set(symbol, {
      ...result,
      symbol,
    })
  }

  return [...map.values()]
}

export function tickerIndexItemToSearchResult(item: TickerIndexItem): TickerSearchResult {
  return {
    symbol: item.symbol,
    name: item.name,
    exchange: item.exchange,
    hasSignals: item.hasSignals,
    readiness: item.readiness,
    convictionPct: null,
    tone: null,
    signalDate: null,
    scorecard: null,
    ...pickEntityFields(item),
  }
}

function pickEntityFields(item: TickerEntityFields): TickerEntityFields {
  return {
    ...(item.entityId !== undefined ? { entityId: item.entityId } : {}),
    ...(item.lei !== undefined ? { lei: item.lei } : {}),
    ...(item.legalName !== undefined ? { legalName: item.legalName } : {}),
    ...(item.displayName !== undefined ? { displayName: item.displayName } : {}),
    ...(item.logo !== undefined ? { logo: item.logo } : {}),
    ...(item.siblingSymbols !== undefined ? { siblingSymbols: item.siblingSymbols } : {}),
  }
}

/** Written all in capitals: at least two letters and none in lower case. */
export function isAllCapitals(value: string): boolean {
  const letters = value.replace(/[^\p{L}]/gu, '')
  return letters.length >= 2 && letters === letters.toUpperCase() && letters !== letters.toLowerCase()
}

/* Two spellings of one name: equal once case, accents, spaces and punctuation go. */
function sameName(a: string, b: string): boolean {
  const key = (value: string) => value.normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
  return key(a) === key(b)
}

/**
 * The name a reader sees. The entity's display name comes first when the backend
 * sends it and it is not written all in capitals (it is curated for readers).
 * Otherwise the listing's own name, the one the company page shows (the legal
 * name only when the listing has none but its symbol). A name in capitals gives
 * way only to the same name in better case ("NOVO NORDISK A/S" to "Novo Nordisk
 * A/S"), never to a different name: "RWE AG" stays, not "RWE Aktiengesellschaft".
 * Names are never re-cased here: "SAP SE" and "LVMH" are right in capitals.
 */
export function tickerEntityDisplayName(item: TickerEntityFields & { name: string; symbol?: string }): string {
  const name = item.name.trim()
  const displayName = item.displayName?.trim()
  const legalName = item.legalName?.trim()
  if (displayName && !isAllCapitals(displayName)) return displayName
  const ownName = name && name.toUpperCase() !== item.symbol?.toUpperCase() ? name : null
  const base = ownName ?? legalName ?? name
  if (!isAllCapitals(base)) return base
  const recased = [displayName, legalName].find((value) => value && !isAllCapitals(value) && sameName(value, base))
  return recased ?? base
}

export function tickerEntitySiblingListings(item: TickerEntityFields): string[] | null {
  if (!item.siblingSymbols || item.siblingSymbols.length <= 1) return null
  return item.siblingSymbols
}

function readBoolean(record: Record<string, unknown>, keys: string[]): boolean | null {
  for (const key of keys) {
    const value = record[key]
    if (typeof value === 'boolean') return value
    if (typeof value === 'number') return value !== 0
    if (typeof value === 'string' && value.trim()) {
      const normalized = value.trim().toLowerCase()
      if (['true', '1', 'yes', 'y'].includes(normalized)) return true
      if (['false', '0', 'no', 'n'].includes(normalized)) return false
    }
  }
  return null
}

function readString(record: Record<string, unknown>, keys: string[]): string | null {
  for (const key of keys) {
    const value = record[key]
    if (typeof value === 'string' && value.trim()) return value.trim()
    if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  }
  return null
}

function readStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value.map((item) => String(item).trim()).filter(Boolean)
}

function readinessFromRecord(record: Record<string, unknown>): TickerReadinessBadge | null {
  const readiness = tickerReadinessBadge({
    isTracked: readBoolean(record, ['isTracked', 'is_tracked', 'tracked']),
    coverageState: readString(record, ['coverageState', 'coverage_state', 'readiness', 'readiness_state']),
    hasPrices: readBoolean(record, ['hasPrices', 'has_prices', 'pricesReady', 'prices_ready']),
    hasTechnicals: readBoolean(record, ['hasTechnicals', 'has_technicals', 'technicalsReady', 'technicals_ready']),
    hasScorecard: readBoolean(record, ['hasScorecard', 'has_scorecard', 'scorecardReady', 'scorecard_ready']),
    missingInputs: readStringList(record.missingInputs ?? record.missing_inputs),
    registryStatus: readString(record, ['registryStatus', 'registry_status', 'status']),
    validationStatus: readString(record, ['validationStatus', 'validation_status']),
    promotionStatus: readString(record, ['promotionStatus', 'promotion_status']),
    scorecardReadiness: readString(record, ['scorecardReadiness', 'scorecard_readiness', 'buildStatus', 'build_status']),
  })
  return readiness.label === 'Tracked' ? null : readiness
}

const TICKER_SYMBOL_PATTERN = /^[A-Z0-9][A-Z0-9.\-]{0,14}$/

function normalizeSiblingSymbols(value: unknown): string[] {
  const seen = new Set<string>()
  for (const raw of readStringList(value)) {
    const symbol = raw.toUpperCase()
    if (TICKER_SYMBOL_PATTERN.test(symbol)) seen.add(symbol)
  }
  return [...seen]
}

/* Logos are fetched and cached on our side and served from our own origin:
   the browser never loads a third-party logo CDN. Anything but a plain path
   under /logos/ (an absolute URL, a protocol-relative one, a query) is dropped. */
const OWN_LOGO_PATH = /^\/logos\/[A-Za-z0-9][A-Za-z0-9._-]{0,120}\.(?:svg|webp|png)$/

export function readOwnLogoPath(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const path = value.trim()
  return OWN_LOGO_PATH.test(path) && !path.includes('..') ? path : null
}

function readRowFields(row: Record<string, unknown>): Pick<IndexRowFields, 'line' | 'aliases' | 'rank' | 'example'> {
  const line = readString(row, ['line'])
  const aliases = readStringList(row.aliases)
  const rank = typeof row.rank === 'number' && Number.isFinite(row.rank) && row.rank >= 1 ? row.rank : null
  return {
    ...(line !== null ? { line } : {}),
    ...(aliases.length > 0 ? { aliases } : {}),
    ...(rank !== null ? { rank } : {}),
    ...(row.example === true ? { example: true as const } : {}),
  }
}

const isOtherKind = (kind: unknown): kind is OtherKind =>
  typeof kind === 'string' && kind !== 'company' && kind !== 'fund' && Object.hasOwn(INSTRUMENT_KINDS, kind)

const SLUG_PATTERN = /^[a-z0-9][a-z0-9-]{0,79}$/

/* A row of a kind this code has no page for is left out: it would open nothing. */
function normalizeOtherItem(id: string, row: Record<string, unknown>): OtherIndexItem | null {
  const { kind, slug } = row
  const name = readString(row, ['name'])
  if (!name || !isOtherKind(kind) || !id.startsWith(`${kind}:`) || typeof slug !== 'string' || !SLUG_PATTERN.test(slug)) return null
  return { id, kind, slug, code: readString(row, ['code']), name, ...readRowFields(row) }
}

export function normalizeTickerIndexItem(value: unknown): SearchIndexItem | null {
  if (!value || typeof value !== 'object') return null
  const row = value as Record<string, unknown>
  const id = readString(row, ['id'])
  if (!id) return null
  if (id.includes(':')) return normalizeOtherItem(id, row)
  const symbol = id.toUpperCase()
  if (!TICKER_SYMBOL_PATTERN.test(symbol)) return null

  const name =
    typeof row.name === 'string' && row.name.trim()
      ? row.name.trim()
      : symbol

  const exchange =
    typeof row.exchange === 'string' && row.exchange.trim()
      ? row.exchange.trim()
      : null

  const entityId = readString(row, ['entityId', 'entity_id'])
  const lei = readString(row, ['lei'])
  const legalName = readString(row, ['legalName', 'legal_name'])
  const displayName = readString(row, ['displayName', 'display_name'])
  const logo = readOwnLogoPath(row.logo)
  const siblingSymbols = normalizeSiblingSymbols(row.siblingSymbols ?? row.sibling_symbols)

  return {
    id: symbol,
    kind: row.kind === 'company' || row.kind === 'fund' ? row.kind : 'unclassified',
    symbol,
    name,
    ...readRowFields(row),
    exchange,
    hasSignals: row.hasSignals === true,
    readiness: readinessFromRecord(row),
    ...(entityId !== null ? { entityId } : {}),
    ...(lei !== null ? { lei } : {}),
    ...(legalName !== null ? { legalName } : {}),
    ...(displayName !== null ? { displayName } : {}),
    ...(logo !== null ? { logo } : {}),
    ...(siblingSymbols.length > 0 ? { siblingSymbols } : {}),
  }
}

export function dedupeCollapsedEntityRows(items: SearchIndexItem[]): SearchIndexItem[] {
  const keptByEntity = new Map<string, TickerIndexItem>()
  const merged: SearchIndexItem[] = []

  for (const item of items) {
    if (!isListing(item) || !item.entityId) {
      merged.push(item)
      continue
    }

    const existing = keptByEntity.get(item.entityId)
    if (!existing) {
      const kept = { ...item }
      keptByEntity.set(item.entityId, kept)
      merged.push(kept)
      continue
    }

    if (!existing.lei && item.lei) existing.lei = item.lei
    if (!existing.legalName && item.legalName) existing.legalName = item.legalName
    if (item.hasSignals) existing.hasSignals = true
    if (item.rank !== undefined) existing.rank = Math.min(item.rank, existing.rank ?? item.rank)
    if (item.aliases) existing.aliases = [...new Set([...(existing.aliases ?? []), ...item.aliases])]

    const siblings = new Set([
      ...(existing.siblingSymbols ?? [existing.symbol]),
      item.symbol,
      ...(item.siblingSymbols ?? []),
    ])
    siblings.add(existing.symbol)
    existing.siblingSymbols = [...siblings]
  }

  const siblingOwners = new Map<string, string>()
  for (const item of merged) {
    if (!isListing(item) || !item.entityId || !item.siblingSymbols) continue
    for (const sibling of item.siblingSymbols) siblingOwners.set(sibling, item.symbol)
  }

  return merged.filter((item) => {
    if (!isListing(item) || item.entityId) return true
    const owner = siblingOwners.get(item.symbol)
    return owner === undefined || owner === item.symbol
  })
}

export function normalizeTickerIndexPayload(payload: unknown, etag: string | null): CachedTickerIndex | null {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null
  const record = payload as Record<string, unknown>
  const items = Array.isArray(record.items)
    ? dedupeCollapsedEntityRows(
        record.items
          .map((item) => normalizeTickerIndexItem(item))
          .filter((item): item is SearchIndexItem => item !== null)
      )
    : []

  return {
    etag,
    version: typeof record.version === 'string' && record.version.trim() ? record.version.trim() : null,
    generatedAt:
      typeof record.generatedAt === 'string' && record.generatedAt.trim() ? record.generatedAt.trim() : null,
    items,
  }
}

export function mapScreenerRowsToTickerSearchResults(rows: ScreenerSignal[]): TickerSearchResult[] {
  return dedupeTickerSearchResults(
    rows.map((row) => ({
      symbol: row.ticker,
      name: row.name ?? row.ticker,
      exchange: null,
      hasSignals: true,
      readiness: null,
      convictionPct: row.conviction === null ? null : Math.round(row.conviction * 100),
      tone: row.direction,
      signalDate: row.signalDate,
      scorecard: null,
    }))
  )
}

/* The ranking's own view of a row: a listing's symbol is its code, and its venue can be typed. One the registry
   does not classify is found by the words that find a company, because its page is the company's. */
type RankedItem = {
  id: string
  kind: InstrumentKind
  name: string
  code: string | null
  item: SearchIndexItem
}

/* Each loaded list being made ready, or ready. */
type Preparation = { steps: ReturnType<typeof prepareSteps<RankedItem>>; ready: PreparedIndex<RankedItem> | null }
const preparations = new WeakMap<readonly SearchIndexItem[], Preparation>()

/* Well under a frame, so the panel opens and the reader types while the list is made ready. */
const SLICE_MS = 6

/** Works on a list until it is ready or the time is up; carries on from where the last call stopped. */
function advance(items: readonly SearchIndexItem[], until: number): PreparedIndex<RankedItem> | null {
  let preparation = preparations.get(items)
  if (!preparation) {
    const rows = items.map((item): RankedItem => isListing(item)
      ? { ...item, kind: item.kind === 'fund' ? 'fund' : 'company', code: item.symbol, venue: tickerMark(item.symbol, item.exchange).venue, item } as RankedItem
      : { ...item, item })
    preparations.set(items, (preparation = { steps: prepareSteps(rows), ready: null }))
  }
  while (!preparation.ready) {
    const step = preparation.steps.next()
    if (step.done) preparation.ready = step.value
    else if (performance.now() >= until) return null
  }
  return preparation.ready
}

/** The index made ready to rank, once per loaded list. Finishes at once whatever `prepareSearchSoon` has left. */
export function prepareSearch(items: readonly SearchIndexItem[]): PreparedIndex<RankedItem> {
  return advance(items, Infinity)!
}

/** The same work in short slices, for when the field opens. Returns how to stop. */
export function prepareSearchSoon(items: readonly SearchIndexItem[]): () => void {
  let timer: ReturnType<typeof setTimeout>
  const slice = () => {
    if (!advance(items, performance.now() + SLICE_MS)) timer = setTimeout(slice, 0)
  }
  timer = setTimeout(slice, 0)
  return () => clearTimeout(timer)
}

export type SearchMatch = {
  item: SearchIndexItem
  /** The tab a second word asked for ("apple dividend"). */
  tab?: string
  /** For a pair of currencies: the one the page is set against. */
  against?: string
}

/** The rows for what the reader typed, best first, whatever their kind (`lib/search/rank.ts`). */
export function searchIndexItems(items: readonly SearchIndexItem[], rawQuery: string, options: RankOptions = {}): SearchMatch[] {
  if (!normalizeTickerSearchQuery(rawQuery)) return []
  return rankRows(prepareSearch(items), rawQuery, options).map(({ row, tab, against }) => ({
    item: row.item,
    ...(tab ? { tab } : {}),
    ...(against ? { against: against.code } : {}),
  }))
}

/** Why those rows, in that order: the parts of each score. */
export function explainSearch(items: readonly SearchIndexItem[], rawQuery: string, options: RankOptions = {}): string {
  return explainRanking(prepareSearch(items), rawQuery, options)
}

/** The same ranking over listings alone, for whoever picks a symbol. */
export function filterTickerIndexItems(
  items: readonly TickerIndexItem[],
  rawQuery: string,
  limit = 8
): TickerSearchResult[] {
  return searchIndexItems(items, rawQuery, { limit })
    .flatMap(({ item }) => (isListing(item) ? [tickerIndexItemToSearchResult(item)] : []))
}

/** What the empty box offers: the most wanted rows, or today's first rows while the index has no ranks. */
export function getFeaturedIndexItems(items: readonly SearchIndexItem[], limit = 8): SearchIndexItem[] {
  const ranked = items.filter((item) => item.rank !== undefined)
  if (ranked.length > 0) return ranked.sort((a, b) => a.rank! - b.rank!).slice(0, limit)
  const preferred = items.filter((item) => isListing(item) && item.hasSignals)
  return (preferred.length > 0 ? preferred : items).slice(0, limit)
}
