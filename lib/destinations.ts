import { instrumentHref } from './instruments/href'
import { DESTINATIONS, placeOn, type CompanyKind, type Destination } from './page-map'
import { fold, letterMask, typingDistance } from './search/text'

export type { CompanyKind, Destination } from './page-map'

export function destinationById(id: string): Destination | null {
  return DESTINATIONS.find((destination) => destination.id === id) ?? null
}

/** The address of a destination, on the page of a kind. */
export function destinationHref(ticker: string, destination: Destination, kind: CompanyKind = 'equity'): string {
  const { tab, chapter } = placeOn(destination, kind)
  return `${instrumentHref(kind === 'fund' ? 'fund' : 'company', ticker, tab)}#${chapter}`
}

/** Words that carry no subject: "is it expensive" is about "expensive". */
const FILLER = new Set(('a about all an and any are as at be best by can company current did do does for from give go had has have how i in is it its last me my '
  + 'much many of now on or over per please rate show stock take tell that the their them there they this to today was were what whats where which who whose why will with would you your').split(' '))

/** Words of many subjects ("price to book", "interest coverage"): one alone names a place only when nothing else is typed. */
const GENERIC = new Set(['coverage', 'equity', 'growth', 'price', 'return', 'share'])

const MIN_WORD = 2
/** A question may carry other words, but at least this share of it must be the topic. */
const MIN_SHARE = 0.5
const PREFIX = 0.8
const TYPO = 0.6
const YEAR = /^(fy)?(19|20)\d\d$/

/**
 * The words that say what a text is about. "P/E" and "10-K" are one word each; accents, case and
 * punctuation do not count. A text of filler alone ("what does it do") is read as one word.
 */
function words(text: string): string[] {
  const all = fold(text.toLowerCase()
    .replace(/['’]s?\b/g, '')
    .replace(/\b([a-z]|\d+) ?[/&-] ?([a-z]|fcf)\b/g, '$1$2'))
    .split(' ')
    .filter((word) => word.length >= MIN_WORD)
  const subject = all.filter((word) => !FILLER.has(word) && !FILLER.has(singular(word)) && !YEAR.test(word))
    .map((word) => word === 'when' ? 'date' : singular(word))
  return subject.length || !all.length ? subject : [all.join(' ')]
}

function singular(word: string): string {
  if (word.length > 4 && word.endsWith('ies')) return `${word.slice(0, -3)}y`
  if (word.length > 3 && word.endsWith('s') && !/(ss|us|is)$/.test(word)) return word.slice(0, -1)
  return word
}

/** Closes a word: the distance is to the beginning of one, and here the whole word counts. */
const END = '.'

/**
 * Whether one slip is between two words. A new letter often makes another word ("scale" for
 * "sale", "store" for "score"), so it needs a longer one.
 */
function oneSlip(typed: string, word: string): boolean {
  if (typed.length <= 5 && letterMask(typed) & ~letterMask(word)) return false
  return typingDistance(typed + END, word + END, 1) !== null
}

/** How well a typed word names a topic's word: 1 the same, less for a start of it or a slip. */
function likeness(typed: string, word: string): number {
  if (typed === word) return 1
  // A question read whole is typed whole.
  if (word.includes(' ')) return 0
  // A word the map knows is spelled right, and a two-letter one ("PE") is whole.
  const known = VOCABULARY.has(typed)
  if (word.startsWith(typed)) return known && typed.length === 2 ? 0 : PREFIX
  if (known || typed[0] !== word[0] || typed.length < 4) return 0
  if (typed.length === 4 && word.length !== 4) return 0
  return oneSlip(typed, word) ? TYPO : 0
}

/** How well the query names one phrase, from 0 to 1. */
function phraseScore(query: readonly string[], phrase: readonly string[]): number {
  if (!phrase.length) return 0
  const best = query.map((typed) => Math.max(...phrase.map((word) => likeness(typed, word))))
  const named = best.filter((score) => score > 0)
  // Every typed word is in the phrase, or the whole phrase is in a longer question.
  const inside = named.length === query.length
  const holds = named.length / query.length >= MIN_SHARE && !(phrase.length === 1 && GENERIC.has(phrase[0]!))
    && phrase.every((word) => query.some((typed) => typed === word || (!word.startsWith(typed) && likeness(typed, word) > 0)))
  if (!inside && !holds) return 0
  return named.reduce((sum, score) => sum + score, 0) / Math.max(query.length, phrase.length)
}

const INDEX = DESTINATIONS.map((destination) => ({
  destination,
  phrases: [destination.label, ...destination.topics].map(words),
}))
const VOCABULARY = new Set(INDEX.flatMap(({ phrases }) => phrases.flat()))

/**
 * The destinations a reader's words name, best first; none when they name none. The same words
 * always give the same list. `kind` is the kind of company on the page; until it is known
 * (null), the places of both kinds are searched.
 */
export function findDestinations(query: string, kind: CompanyKind | null, limit = 5): Destination[] {
  const typed = words(query.slice(0, 200))
  if (!typed.length) return []
  // The first two letters are read against the names on view alone, unless they are a whole word ("PE").
  const begun = typed.length === 1 && typed[0]!.length <= 2 && !VOCABULARY.has(typed[0]!)
  const found = INDEX
    .filter(({ destination }) => !kind || destination.kinds.includes(kind))
    .map(({ destination, phrases }) => ({
      destination,
      score: Math.max(...(begun ? phrases.slice(0, 1) : phrases).map((phrase) => phraseScore(typed, phrase))),
      opens: phrases[0]![0]!.startsWith(typed[0]!),
    }))
    .filter(({ score }) => score > 0)
    // Of equal scores, the section whose own name begins with the words comes first; then the map's order.
    .sort((left, right) => right.score - left.score || Number(right.opens) - Number(left.opens))
  return found.filter(({ score }) => score >= found[0]!.score / 2).slice(0, limit).map(({ destination }) => destination)
}

/** A text that asks: a question mark, "why" anywhere, or a first word that opens a question or an order to explain. */
const ASKS = new RegExp('[?\u00bf]|\\bwhy\\b|^\\W*(?:what|whats|how|when|where|who|whom|whose|which|is|are|am|was|were|do|does|did|can|could|should|shall|'
  + 'will|would|has|have|had|may|might|explain|compare|describe|summari[sz]e|analy[sz]e|tell|calculate|predict|discuss|list|write)\\b', 'i')

/** Words around the name of a place that do not change which place it is. */
const ASIDE = new Set(('open see view jump find section tab page chapter chart graph table data number figure history latest last current recent '
  + 'annual yearly quarterly year quarter').split(' '))

/**
 * The place a text names and says nothing else about, so that Enter can go there; null when the
 * text asks something, or holds a word the place does not account for. The company's own name and
 * a few words that only point ("latest", "chart") are allowed beside it. A label typed from its
 * start ("What the price ass") is a name, though it opens like a question.
 */
export function namedDestination(text: string, kind: CompanyKind | null, company?: { ticker: string; name: string }): Destination | null {
  const typed = words(text.slice(0, 200))
  const own = new Set(company ? words(`${company.ticker} ${company.name}`) : [])
  const start = text.trim().toLowerCase()
  const asks = ASKS.test(text)
  for (const names of [typed, typed.filter((word) => !ASIDE.has(word) && !own.has(word))]) {
    const destination = names.length ? findDestinations(names.join(' '), kind, 1)[0] : undefined
    if (!destination) continue
    if (asks) {
      if (destination.label.toLowerCase().startsWith(start)) return destination
      continue
    }
    const { phrases } = INDEX.find((entry) => entry.destination === destination)!
    if (phrases.some((phrase) => names.every((name) => phrase.some((word) => likeness(name, word) > 0)))) return destination
  }
  return null
}
