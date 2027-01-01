import { getFeaturedIndexItems, normalizeTickerSearchQuery, prepareSearch, searchIndexItems, type SearchIndexItem } from '../ticker-search'
import { MOST, type ListingsAnswer, type SearchAnswer, type SearchQuestion } from './question'
import type { SearchRows } from './rows'

const ROWS = 8

const texts = (value: unknown, most: number): string[] | null =>
  Array.isArray(value) && value.length <= most && value.every((one) => typeof one === 'string' && one.length <= 100) ? value : null

/** The question in a body, or null when it is not one. */
export function readQuestion(body: unknown): SearchQuestion | null {
  if (!body || typeof body !== 'object') return null
  const { words, recent, among, symbols } = body as Record<string, unknown>
  if (symbols !== undefined) { const asked = texts(symbols, MOST.symbols); return asked && { symbols: asked } }
  if (typeof words !== 'string') return null
  if (among === 'listings') return { words: words.slice(0, MOST.words), among }
  const opened = texts(recent, MOST.recent)
  return opened && { words: words.slice(0, MOST.words), recent: opened }
}

/** Ranks, and forgets the words: the ranking keeps what it looked up between the keys of one reader, and this server has many. */
function ranked(items: readonly SearchIndexItem[], words: string, recent: readonly string[] = []) {
  if (!normalizeTickerSearchQuery(words)) return []
  try { return searchIndexItems(items, words, { limit: ROWS, recent }) } finally { prepareSearch(items).lookups.clear() }
}

const logos = new WeakMap<SearchRows, boolean>()
function hasLogos(list: SearchRows): boolean {
  let known = logos.get(list)
  if (known === undefined) logos.set(list, known = list.listings.some((item) => item.logo))
  return known
}

export function answerSearch(list: SearchRows, question: SearchQuestion): SearchAnswer | ListingsAnswer {
  if ('symbols' in question)
    return { listings: Object.fromEntries(question.symbols.flatMap((symbol) => { const item = list.bySymbol.get(symbol.toUpperCase()); return item ? [[symbol, item]] : [] })) }
  if ('among' in question)
    return { matches: ranked(list.listings, question.words).slice(0, 6), recent: [], featured: [], logos: false, count: list.listings.length }
  const { words, recent } = question, typed = normalizeTickerSearchQuery(words) !== ''
  return {
    matches: ranked(list.items, words, recent),
    recent: typed ? [] : recent.flatMap((id) => list.byId.get(id) ?? []),
    featured: typed ? [] : getFeaturedIndexItems(list.items, ROWS).filter(({ id }) => !recent.includes(id)),
    logos: hasLogos(list),
    count: list.items.length,
  }
}
