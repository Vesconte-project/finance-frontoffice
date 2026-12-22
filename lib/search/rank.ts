import { TOPICS, COMPANY_FORMS, KIND_WORDS, NAME_LANGUAGES, SAME_WORD } from './vocabulary'
import { COMPANY_NAMES, COUNTRY_ADJECTIVES, COUNTRY_NAMES, EURO_AREA_NAMES, THING_NAMES } from './other-names'
import { FINGER_SLIP, bitCount, fold, isJoining, letterMask, typingDistance, words } from './text'

/**
 * Which rows a query should bring up, and in what order.
 *
 *   score = how sure the match is × how wanted the row is
 *
 * How sure: each typed word finds words of the index (whole, half typed, inside,
 * or mistyped); a row is judged by its best field: how much of that name was
 * typed, from where, and in what order. How wanted: the row's `rank` in the index.
 * Then the first rows are spread over the kinds that match about as well.
 *
 * Pure: no React, no network, no clock. `prepare` once per index, `rankRows` per key.
 */

export type SearchableRow = {
  id: string
  /** An instrument kind. A kind this module does not know is matched by name like any other. */
  kind: string
  name: string
  code?: string | null
  /** The row's place among all rows by how many readers want it; 1 is the most wanted. */
  rank?: number | null
  aliases?: readonly string[]
  line?: string | null
  exchange?: string | null
  /** The venue as the row shows it, when it is not the exchange's own name. */
  venue?: string | null
  legalName?: string
  displayName?: string
  siblingSymbols?: readonly string[]
}

/* ---- Weights. Every number that shapes the order is here. ---- */

export const WEIGHTS = {
  /** How a typed word meets a word of the index. */
  word: {
    whole: 1,
    /** The last word, still being typed. */
    halfTyped: 0.95,
    /** An earlier word cut short: "inter brok". */
    cutShort: 0.86,
    /** In the middle of a word: "soft" in Microsoft. */
    inside: 0.5,
    /** Taken off for each typing slip. */
    slip: 0.2,
    /** Kept when the first letter is wrong; people rarely miss it. */
    wrongFirstLetter: 0.8,
    /** Kept when the index word is a translation or an everyday word for the row's own. */
    sameMeaning: 0.93,
  },
  /** Where in the name the words sit. */
  shape: {
    start: 0.8,
    inside: 0.62,
    /** Added as more of the name is typed. */
    cover: 0.15,
    /** Kept when the words come in another order, or not side by side. */
    otherOrder: 0.94,
  },
  /** Fields: alone, and when they only complete what another field matched. */
  field: {
    code: { alone: 1, beside: 0.9 },
    otherCode: { alone: 0.96, beside: 0.9 },
    name: { alone: 1, beside: 0.95 },
    alias: { alone: 0.97, beside: 0.95 },
    /** What a fund is about, or the index it follows: its subject, not its name. */
    subject: { alone: 0.88, beside: 0.95 },
    adjective: { alone: 0.72, beside: 0.9 },
    initials: { alone: 0.8, beside: 0.7 },
    place: { alone: 0.6, beside: 0.97 },
    line: { alone: 0.5, beside: 0.9 },
    venue: { alone: 0.4, beside: 0.85 },
  },
  /** Another name only counts in full; half of one says less than half of the row's own name. */
  partOfAlias: 0.83,
  /** A code only counts from its start; half of one says less than half of a name. */
  codeStart: 0.72,
  /** How steeply a weaker match costs. */
  sureness: 2.6,
  /** What the least wanted row keeps. */
  leastWanted: 0.16,
  /** The rank at which nobody wants a row any more. */
  lastRank: 9000,
  /** What a row is taken to rank when the index sends none: a company with several listings, one in its own market, any other. */
  guessedRank: { severalListings: 300, plainCode: 900, other: 1500 },
  reading: {
    /** Two typed words read as one ("game stop"). */
    joined: 0.97,
    /** Every letter typed spells a code ("brk-a"), so a reading that leaves one out is worth less. */
    besideCode: 0.85,
    /** The second word says what about it ("apple dividend"). */
    topic: 0.93,
    /** … and the kind has no such tab. */
    topicWithoutTab: 0.7,
    /** … or another row answers to both words by itself, which is this sure. */
    topicBesideAnswer: 0.55,
    answer: 0.6,
    /** The second word names the kind ("gold etf"). */
    kindMeant: 1,
    otherKind: 0.5,
    /** The last word is barely begun, and is left out for now ("apple e"). */
    begun: 0.8,
    /** Nothing matched it all: the closest without one word. */
    withoutOneWord: 0.6,
  },
  pair: { whole: 1, halfTyped: 0.93 },
  /** A slip next to a row that matched well without one. */
  slipBesideGood: 0.5,
  goodMatch: 0.76,
  /** From here up a match is a whole name, or its first word in full. */
  wholeName: 0.85,
  /** Rows under this share of the best score are not worth showing. */
  noise: 0.07,
  /** Each earlier row of the same kind costs the next one this much, up to three. */
  sameKind: 0.86,
  /** The most a row opened lately gains, the newest first. */
  habit: 0.14,
} as const

/* Slips allowed by the length of the word, as Algolia does; a four-letter word forgives only a finger's slip. */
const TYPO_LETTERS = { finger: 4, one: 5, two: 8 } as const
const MAX_WORDS = 6
const KEPT_LOOKUPS = 60

/* ---- The prepared index ---- */

type FieldType = keyof typeof WEIGHTS.field

type Posting = { field: number; at: number; span: number; letters: number; quality: number }

type Field = { row: number; type: FieldType; letters: number; text: string }

type Money = { row: number; code: string }

export type PreparedIndex<Row extends SearchableRow = SearchableRow> = {
  rows: readonly Row[]
  terms: string[]
  masks: Int32Array
  lengths: Uint8Array
  /** The terms a typing slip may mean: words of names, not codes. */
  slippable: Int32Array
  /** The terms a piece in the middle may mean: single words of a row's own name. */
  openable: Int32Array
  /** What each typed word met, kept between keys: the earlier words of a query do not change. */
  lookups: Map<string, TermMatch[]>
  postings: Posting[][]
  fields: Field[]
  wanted: Float64Array
  /** Every whole name of a currency, and its code. */
  money: Map<string, Money>
}

const sameWords = new Map<string, readonly string[]>()
for (const group of SAME_WORD) for (const word of group) sameWords.set(word, [...(sameWords.get(word) ?? []), ...group])

/* Keyed the way a row's name is read, so a line may be written with its small words. */
const companyNames = new Map(Object.entries(COMPANY_NAMES).map(([name, others]) => [core(fold(name), true).join(' '), others.map(fold)]))


/** The words that carry a name: no legal form, no joining word. All of them when nothing else is left. */
function core(folded: string, listing: boolean): string[] {
  const all = words(folded)
  const kept = all.filter((word, i) => !isWeak(all, i, listing))
  return kept.length > 0 ? kept : all
}

function isWeak(all: readonly string[], i: number, listing: boolean): boolean {
  if (isJoining(all[i])) return true
  if (!listing) return false
  if (COMPANY_FORMS.has(all[i])) return true
  return i > 0 && all[i].length <= 2 && (all[i - 1] === 'class' || all[i - 1] === 'series')
}

function displayNames(type: 'region' | 'currency', code: string): string[] {
  const names = new Set<string>()
  for (const language of NAME_LANGUAGES) {
    const name = namesIn(language, type)?.of(code)
    if (name && name !== code) names.add(fold(name))
  }
  return [...names]
}

const nameReaders = new Map<string, Intl.DisplayNames | null>()
function namesIn(language: string, type: 'region' | 'currency'): Intl.DisplayNames | null {
  const key = `${language}:${type}`
  if (!nameReaders.has(key)) {
    let reader: Intl.DisplayNames | null = null
    try {
      reader = new Intl.DisplayNames([language], { type, fallback: 'code' })
    } catch {
      // A browser without the data keeps the names the index sends.
    }
    nameReaders.set(key, reader)
  }
  return nameReaders.get(key) ?? null
}

const isCode = (type: FieldType) => type === 'code' || type === 'otherCode' || type === 'initials'

/* Phrases by their first word, so a name is only compared with the few that could be in it. */
type Phrases<Value> = Map<string, Array<{ phrase: string; value: Value }>>

const thingNames: Phrases<readonly string[]> = new Map()
for (const [phrase, names] of THING_NAMES) addPhrase(thingNames, core(fold(phrase), false).join(' '), names.map(fold))

function addPhrase<Value>(phrases: Phrases<Value>, phrase: string, value: Value) {
  const first = phrase.split(' ', 1)[0]
  phrases.set(first, [...(phrases.get(first) ?? []), { phrase, value }])
}

function phrasesIn<Value>(phrases: Phrases<Value>, name: string): Set<Value> {
  const found = new Set<Value>()
  for (const word of new Set(words(name))) {
    for (const { phrase, value } of phrases.get(word) ?? []) if (` ${name} `.includes(` ${phrase} `)) found.add(value)
  }
  return found
}

function guessedRank(row: SearchableRow): number {
  const guess = WEIGHTS.guessedRank
  if ((row.siblingSymbols?.length ?? 0) > 1) return guess.severalListings
  return row.code && /^[A-Z]{1,5}$/.test(row.code) ? guess.plainCode : guess.other
}

function wantedShare(row: SearchableRow): number {
  const rank = Math.max(1, row.rank ?? guessedRank(row))
  return Math.max(0, 1 - Math.log(rank) / Math.log(WEIGHTS.lastRank))
}

export function prepare<Row extends SearchableRow>(rows: readonly Row[]): PreparedIndex<Row> {
  const byTerm = new Map<string, Posting[]>()
  const fields: Field[] = []
  const money = new Map<string, Money>()

  const post = (term: string, posting: Posting) => {
    const known = byTerm.get(term)
    if (known) known.push(posting)
    else byTerm.set(term, [posting])
  }

  const addField = (row: number, type: FieldType, folded: string, listing = false) => {
    if (!folded) return
    const all = words(folded)
    const strong = core(folded, listing)
    const only = strong.length === all.length
    const field = fields.length
    fields.push({ row, type, letters: strong.join('').length, text: folded })
    let at = 0
    const seen: string[] = []
    all.forEach((word, i) => {
      if (!only && isWeak(all, i, listing)) {
        if (word !== '&') post(word, { field, at, span: 0, letters: 0, quality: 1 })
        return
      }
      post(word, { field, at, span: 1, letters: word.length, quality: 1 })
      if (type === 'name' || type === 'alias' || type === 'subject') {
        for (const other of sameWords.get(word) ?? []) {
          if (other !== word) post(other, { field, at, span: 1, letters: word.length, quality: WEIGHTS.word.sameMeaning })
        }
      }
      // "JP Morgan" is also typed "jpmorgan", "S&P 500" "sp500".
      let joined = word
      for (let back = 1; back <= 2 && back <= seen.length; back += 1) {
        joined = seen[seen.length - back] + joined
        post(joined, { field, at: at - back, span: back + 1, letters: joined.length, quality: 1 })
      }
      seen.push(word)
      at += 1
    })
  }

  // The countries the index itself carries, with every name they go by.
  const places: Phrases<{ code: string; names: string[] }> = new Map()
  const countryNames = new Map<string, string[]>()
  for (const row of rows) {
    if (row.kind !== 'country' || !row.code) continue
    const own = fold(row.name)
    const names = [...new Set([...displayNames('region', row.code), ...(COUNTRY_NAMES[row.code] ?? []), row.code.toLowerCase()])].filter((name) => name !== own)
    countryNames.set(row.id, names)
    const place = { code: row.code.toLowerCase(), names: [own, ...names, ...(COUNTRY_ADJECTIVES[row.code] ?? [])] }
    // Two letters are a country only in "US": "de" and "no" are words.
    for (const name of [own, ...names]) if (name.length > 2 || name === 'us' || name === 'uk') addPhrase(places, name, place)
  }

  rows.forEach((row, r) => {
    const listing = row.kind === 'company' || row.kind === 'fund'
    if (row.code) {
      const folded = fold(row.code)
      const compact = folded.replace(/ /g, '')
      addField(r, 'code', compact)
      const local = words(folded)[0]
      if (local !== compact && local.length > 1) addField(r, 'otherCode', local)
    }
    for (const sibling of row.siblingSymbols ?? []) {
      if (sibling !== row.code) addField(r, 'otherCode', fold(sibling).replace(/ /g, ''))
    }

    const names = [...new Set([row.name, row.displayName, row.legalName].flatMap((name) => (name ? [fold(name)] : [])))]
    for (const name of names) addField(r, 'name', name, listing)
    const cores = names.map((name) => core(name, listing))
    const own = new Set(cores.map((name) => name.join(' ')))

    const aliases = new Set((row.aliases ?? []).map(fold))
    const subjects = new Set<string>()
    if (row.kind === 'company') {
      for (const name of own) for (const other of companyNames.get(name) ?? []) aliases.add(other)
    } else {
      for (const name of own) {
        for (const others of phrasesIn(thingNames, name)) for (const other of others) (row.kind === 'fund' ? subjects : aliases).add(other)
        if (row.kind !== 'country') for (const place of phrasesIn(places, name)) {
          for (const known of place.names) addField(r, 'place', known)
          // "us10y", "de2y": how charting sites write a government yield.
          if (row.kind === 'yields') for (const years of ['2', '5', '10', '30']) aliases.add(`${place.code}${years}y`)
        }
        if (/\b(euro area|eurozone|ecb|euribor)\b/.test(name)) for (const known of EURO_AREA_NAMES) addField(r, 'place', known)
      }
    }
    if (row.kind === 'country') for (const name of countryNames.get(row.id) ?? []) aliases.add(name)
    if (row.kind === 'country' && row.code) for (const name of COUNTRY_ADJECTIVES[row.code] ?? []) addField(r, 'adjective', fold(name))
    if (row.kind === 'currency' && row.code) {
      const spoken = displayNames('currency', row.code)
      for (const name of spoken) aliases.add(name)
      // "yen", "real", "libra": the word for the money itself, last in English and first in the others.
      const short = [...own].map((name) => name.split(' ').pop()!).concat(spoken.map((name) => name.split(' ')[0]))
      for (const name of [row.code.toLowerCase(), ...own, ...aliases, ...short]) {
        const known = money.get(name)
        if (known === undefined || (rows[known.row].rank ?? Infinity) > (row.rank ?? Infinity)) money.set(name, { row: r, code: row.code })
      }
    }
    if ((row.kind === 'crypto' || row.kind === 'commodity') && row.code?.length === 3) {
      const code = row.code.toLowerCase()
      if (!money.has(code)) money.set(code, { row: r, code: row.code })
    }
    for (const alias of aliases) if (alias && !own.has(alias)) addField(r, 'alias', alias)
    for (const subject of subjects) if (!own.has(subject) && !aliases.has(subject)) addField(r, 'subject', subject)

    if (row.kind === 'company') {
      for (const name of cores) if (name.length > 1) addField(r, 'initials', name.map((word) => word[0]).join(''))
    }
    if (row.line) addField(r, 'line', fold(row.line))
    if (row.exchange) addField(r, 'venue', fold(row.exchange))
    if (row.venue && row.venue !== row.exchange) addField(r, 'venue', fold(row.venue))
  })

  const terms = [...byTerm.keys()].sort()
  const postings = terms.map((term) => byTerm.get(term)!)
  const which = (test: (posting: Posting) => boolean) => Int32Array.from(terms.keys()).filter((term) => postings[term].some(test))
  return {
    rows,
    terms,
    masks: Int32Array.from(terms, letterMask),
    lengths: Uint8Array.from(terms, (term) => Math.min(255, term.length)),
    postings,
    slippable: which((posting) => !isCode(fields[posting.field].type)),
    openable: which((posting) => posting.span <= 1 && fields[posting.field].type === 'name'),
    lookups: new Map(),
    fields,
    wanted: Float64Array.from(rows, wantedShare),
    money,
  }
}

/* ---- One typed word against the index ---- */

type TermMatch = { term: number; quality: number; share: number; how: string; slips: number }

function firstAtOrAfter(terms: readonly string[], word: string): number {
  let low = 0
  let high = terms.length
  while (low < high) {
    const middle = (low + high) >> 1
    if (terms[middle] < word) low = middle + 1
    else high = middle
  }
  return low
}

function slipsAllowed(word: string, more: boolean): number {
  if (/\d/.test(word) || word.length < TYPO_LETTERS.finger) return 0
  if (more) return word.length >= 10 ? 3 : word.length >= 6 ? 2 : 0
  return word.length >= TYPO_LETTERS.two ? 2 : word.length >= TYPO_LETTERS.one ? 1 : FINGER_SLIP
}

function wholeWord(index: PreparedIndex, word: string): TermMatch[] {
  const term = firstAtOrAfter(index.terms, word)
  return index.terms[term] === word ? [{ term, quality: WEIGHTS.word.whole, share: 1, how: 'whole word', slips: 0 }] : []
}

function matchWord(index: PreparedIndex, word: string, last: boolean, alone: boolean, slips: 'none' | 'some' | 'more'): TermMatch[] {
  const { terms, masks, lengths } = index
  const { word: weights } = WEIGHTS
  const found: TermMatch[] = []
  let at = firstAtOrAfter(terms, word)
  const begins = last || alone || word.length > 1
  for (; at < terms.length && terms[at].startsWith(word); at += 1) {
    const whole = terms[at].length === word.length
    if (!whole && !begins) break
    found.push({
      term: at,
      quality: whole ? weights.whole : last ? weights.halfTyped : weights.cutShort,
      share: word.length / terms[at].length,
      how: whole ? 'whole word' : 'start of',
      slips: 0,
    })
  }
  const limit = slips === 'none' ? 0 : slipsAllowed(word, slips === 'more')
  const mask = letterMask(word)
  if (word.length >= 3 && slips !== 'none') {
    for (const term of index.openable) {
      if (lengths[term] <= word.length || (mask & ~masks[term]) !== 0) continue
      const other = terms[term]
      if (!other.startsWith(word) && other.includes(word)) {
        found.push({ term, quality: weights.inside, share: word.length / other.length, how: 'inside', slips: 0 })
      }
    }
  }
  if (limit > 0) {
    const missing = Math.ceil(limit)
    const shortest = word.length - missing
    for (const term of index.slippable) {
      if (lengths[term] < shortest || bitCount(mask & ~masks[term]) > missing) continue
      const other = terms[term]
      if (other.startsWith(word)) continue
      const right = other[0] === word[0] || (other[0] === word[1] && other[1] === word[0])
      // A wrong first letter is believed in a whole word, with no other slip.
      if (!right && other.length > word.length + 1) continue
      // A whole word a slip away, or the beginning of a longer one.
      const near = typingDistance(word, other, right ? limit : 1)
      if (!near) continue
      const complete = near.length === other.length
      if (!right && !complete) continue
      found.push({
        term,
        quality: (complete ? weights.whole : last ? weights.halfTyped : weights.cutShort) * (1 - weights.slip * near.cost) * (right ? 1 : weights.wrongFirstLetter),
        share: near.length / other.length,
        how: 'mistyped',
        slips: near.cost,
      })
    }
  }
  return found
}

/* ---- One reading of the query against the rows ---- */

type FieldHit = { quality: number; at: number; span: number; letters: number; how: string; slips: number }

type Match = { row: number; sure: number; slips: number; field: number }

function matchRows(index: PreparedIndex, typed: readonly string[], find: (word: string, last: boolean, alone: boolean) => TermMatch[], lastOpen: boolean): Map<number, Match> {
  const { fields, postings } = index
  const met = typed.map((word, j) => {
    const terms = find(word, lastOpen && j === typed.length - 1, typed.length === 1)
    return { j, terms, size: terms.reduce((sum, { term }) => sum + postings[term].length, 0) }
  })
  const perWord: Array<Map<number, FieldHit>> = []
  const perRow: Array<Map<number, { quality: number; slips: number }>> = []
  let before: Map<number, unknown> | null = null
  // The rarest word first: the others only look at the rows it left.
  for (const { j, terms } of met.sort((a, b) => a.size - b.size)) {
    const hits = new Map<number, FieldHit>()
    const rows = new Map<number, { quality: number; slips: number }>()
    const letter = typed[j].length === 1
    for (const { term, quality, share, how, slips } of terms) {
      for (const posting of postings[term]) {
        const field = fields[posting.field]
        if (before && !before.has(field.row)) continue
        // One letter only begins a name or a code; otherwise it is in everything.
        if (letter && typed.length === 1 && how !== 'whole word' && (posting.at > 0 || field.type === 'place' || field.type === 'subject')) continue
        if (how === 'inside' && (field.type !== 'name' || posting.span > 1)) continue
        // A code one letter off is another code, not a typing slip.
        if (slips > 0 && isCode(field.type)) continue
        const value = quality * posting.quality
        const known = hits.get(posting.field)
        const letters = posting.letters * share
        if (!known || value > known.quality || (value === known.quality && letters > known.letters)) {
          hits.set(posting.field, { quality: value, at: posting.at, span: posting.span, letters, how, slips })
        }
        const beside = value * WEIGHTS.field[field.type].beside
        const row = rows.get(field.row)
        if (!row || beside > row.quality) rows.set(field.row, { quality: beside, slips })
      }
    }
    perWord[j] = hits
    perRow[j] = rows
    before = rows
    if (rows.size === 0) return new Map()
  }

  const best = new Map<number, Match>()
  const total = typed.reduce((sum, word) => sum + word.length, 0)
  const done = new Set<number>()
  for (let j = 0; j < typed.length; j += 1) {
    for (const f of perWord[j].keys()) {
      if (done.has(f)) continue
      done.add(f)
      const field = fields[f]
      if (typed.some((_, other) => !perRow[other].has(field.row))) continue
      const { sure, slips } = judgeField(index, f, typed, perWord, perRow, total)
      const known = best.get(field.row)
      if (!known || sure > known.sure) best.set(field.row, { row: field.row, sure, slips, field: f })
    }
  }
  return best
}

function judgeField(
  index: PreparedIndex,
  f: number,
  typed: readonly string[],
  perWord: ReadonlyArray<Map<number, FieldHit>>,
  perRow: ReadonlyArray<Map<number, { quality: number; slips: number }>>,
  total: number,
): { sure: number; slips: number } {
  const field = index.fields[f]
  const { shape } = WEIGHTS
  let quality = 0
  let slips = 0
  let letters = 0
  let whole = true
  let start = false
  let inOrder = true
  let next = -1
  for (let j = 0; j < typed.length; j += 1) {
    const part = typed[j].length / total
    const hit = perWord[j].get(f)
    if (!hit) {
      const other = perRow[j].get(field.row)!
      quality += part * other.quality
      slips += other.slips
      continue
    }
    quality += part * hit.quality
    slips += hit.slips
    letters += hit.letters
    if (hit.how !== 'whole word') whole = false
    if (hit.at === 0 && hit.how !== 'inside') start = true
    if (next >= 0 && hit.at !== next) inOrder = false
    next = hit.at + hit.span
  }
  const cover = Math.min(1, letters / Math.max(1, field.letters))
  const all = cover >= 0.999
  const from = field.type === 'code' || field.type === 'otherCode' ? WEIGHTS.codeStart : shape.start
  const part = !(all && whole) && (field.type === 'alias' || field.type === 'subject') ? WEIGHTS.partOfAlias : 1
  const place = all && whole ? 1 : (start ? from : shape.inside) + shape.cover * cover
  // Slips over a whole name still beat half of another one.
  const sure = quality * place * (inOrder ? 1 : shape.otherOrder) * WEIGHTS.field[field.type].alone * part
  return { sure, slips }
}

/* ---- Readings: what the words could mean ---- */

type Reading = {
  words: string[]
  weight: number
  /** The last word may still be being typed. */
  open: boolean
  /** Only a whole word will do: a code written with its mark. */
  exact?: boolean
  /** The word made of two typed ones: not also searched for slips. */
  joined?: string
  topics?: string[]
  kinds?: readonly string[]
  note: string
}

const topicWords = new Map<string, string[]>()
for (const [topic, { words: list }] of Object.entries(TOPICS)) {
  for (const word of list) topicWords.set(word, [...(topicWords.get(word) ?? []), topic])
}
const secondWords = [...new Set([...topicWords.keys(), ...Object.keys(KIND_WORDS)])].sort()

function secondWord(word: string, last: boolean): { word: string; begun: boolean } | null {
  if (topicWords.has(word) || Object.hasOwn(KIND_WORDS, word)) return { word, begun: false }
  if (last) {
    const from = firstAtOrAfter(secondWords, word)
    if (secondWords[from]?.startsWith(word)) return { word: secondWords[from], begun: word.length < 3 }
  }
  if (word.length < 5) return null
  const near = secondWords.find((other) => {
    const distance = other.length >= word.length - 1 ? typingDistance(word, other, 1) : null
    return distance !== null && (last || distance.length === other.length)
  })
  return near ? { word: near, begun: false } : null
}

function readings(query: string, ended: boolean): Reading[] {
  const all = words(query).slice(0, MAX_WORDS)
  const strong = all.filter((word) => !isJoining(word) && !COMPANY_FORMS.has(word))
  const main = strong.length > 0 ? strong : all.filter((word) => word !== '&')
  if (main.length === 0) return []
  const { reading } = WEIGHTS
  // "bank of a": a joining word at the end may be the start of another one; it is simply not needed.
  const open = !ended && all[all.length - 1] === main[main.length - 1]
  // "gold etf": the legal form is left out of the name, but it did say which kind.
  const kind = all.length > main.length ? all.find((word) => COMPANY_FORMS.has(word) && Object.hasOwn(KIND_WORDS, word)) : undefined
  const list: Reading[] = [{ words: main, weight: 1, open, ...(kind ? { kinds: KIND_WORDS[kind] } : {}), note: 'as typed' }]
  // "brk-a", "sap.de": a code written with its mark.
  const compact = all.join('')
  if (all.length > 1 && compact.length <= 8) list.unshift({ words: [compact], weight: 1, open: false, exact: true, note: 'one code' })

  if (main.length > 1) {
    for (let i = 0; i + 1 < main.length; i += 1) {
      const joined = [...main.slice(0, i), main[i] + main[i + 1], ...main.slice(i + 2)]
      list.push({ words: joined, joined: joined[i], weight: reading.joined, open, note: 'two words as one' })
    }
  }
  // Legal forms double as kind words ("gold etf", "apple stock"), so they are looked for in every word.
  if (all.length > 1) {
    all.forEach((word, i) => {
      if (word === '&') return
      const last = i === all.length - 1 && !ended
      const second = secondWord(word, last)
      if (!second) return
      const rest = all.filter((other, at) => at !== i && !isJoining(other) && !COMPANY_FORMS.has(other))
      if (rest.length === 0) return
      const topics = topicWords.get(second.word)
      const kinds = Object.hasOwn(KIND_WORDS, second.word) ? KIND_WORDS[second.word] : undefined
      const openRest = !last && open
      if (second.begun) list.push({ words: rest, weight: reading.begun, open: openRest, note: `"${word}" barely begun` })
      else {
        if (kinds) list.push({ words: rest, weight: 1, open: openRest, kinds, note: `"${second.word}" names the kind` })
        if (topics) list.push({ words: rest, weight: reading.topic, open: openRest, topics, note: `"${second.word}" says what about it` })
      }
    })
  }
  return list
}

/** "eurusd", "eur/usd", "usd to eur", "euro dollar", and the last one half typed. */
function readPair(index: PreparedIndex, rawQuery: string): { base: number; code: string; against: Money; whole: boolean } | null {
  const text = fold(rawQuery).replace(/^\d+ /, '').replace(/ x$/, '')
  const compact = /^([a-z]{3})([a-z]{1,3})$/.exec(text)
  const marked = /[/\-]|\b(?:to|vs|in|em|para|versus)\b/i.test(rawQuery)
  const parts = compact ? [compact[1], compact[2]] : null
  const spoken = words(text).filter((word) => !['to', 'vs', 'versus', 'in', 'em', 'para', 'a', '&'].includes(word))
  const splits = parts ? [parts] : spoken.slice(1).map((_, i) => [spoken.slice(0, i + 1).join(' '), spoken.slice(i + 1).join(' ')])
  for (const [first, second] of splits) {
    const base = index.money.get(first)
    if (!base) continue
    const against = index.money.get(second)
    if (against) {
      if (against.row !== base.row) return { base: base.row, code: base.code, against, whole: true }
      continue
    }
    // Half typed: only a currency's code, unless a mark or a word already said it is a pair.
    if (parts && first !== base.code.toLowerCase()) continue
    if (second.length < (marked ? 1 : 2)) continue
    let likely: Money | null = null
    for (const [name, money] of index.money) {
      const code = name === money.code.toLowerCase()
      if ((!code && !marked) || !name.startsWith(second) || money.row === base.row) continue
      if (!likely || index.wanted[money.row] > index.wanted[likely.row]) likely = money
    }
    if (likely) return { base: base.row, code: base.code, against: likely, whole: false }
  }
  return null
}

/** The dollar is what the others are quoted in, so a pair with it is the other currency's page. */
function turnToTheOther(pair: ReturnType<typeof readPair>): ReturnType<typeof readPair> {
  if (!pair || pair.code !== 'USD') return pair
  return { ...pair, base: pair.against.row, code: pair.against.code, against: { row: pair.base, code: pair.code } }
}

/* ---- The answer ---- */

export type ScoreParts = {
  /** What was typed and what it met: `"appl" start of "apple" (name)`. */
  reading: string
  field: string
  /** 0 to 1: how sure the match is. */
  sure: number
  slips: number
  /** 0 to 1: how wanted the row is, from its rank. */
  wanted: number
  /** What the reader's own recent opens added; 1 is nothing. */
  habit: number
  /** What earlier rows of the same kind took off; 1 is nothing. */
  spread: number
  score: number
}

export type RankedRow<Row extends SearchableRow = SearchableRow> = {
  row: Row
  /** The tab a second word asked for. */
  tab?: string
  /** For a pair: the code of the currency the page is set against. */
  against?: { code: string; row: Row }
  parts: ScoreParts
}

export type RankOptions = {
  limit?: number
  /** Ids of rows opened lately, the newest first. */
  recent?: readonly string[]
}

type Candidate = Match & { reading: Reading; weight: number; tab?: string; against?: Money }

function tabFor(kind: string, topics: readonly string[]): string | undefined {
  for (const topic of topics) {
    const tabs: Partial<Record<string, string>> = TOPICS[topic].tabs
    if (tabs[kind]) return tabs[kind]
  }
  return undefined
}

/* A row that answers to every word is the thing asked for, so a tab of another row is the lesser reading. */
function candidates(index: PreparedIndex, list: readonly Reading[], more: boolean): Map<number, Candidate> {
  const find = (reading: Reading) => (word: string, last: boolean, alone: boolean) => {
    if (reading.exact) return wholeWord(index, word)
    const slips = word === reading.joined ? 'none' : more ? 'more' : 'some'
    const key = `${word}|${last}|${alone}|${slips}`
    let found = index.lookups.get(key)
    if (!found) {
      if (index.lookups.size >= KEPT_LOOKUPS) index.lookups.clear()
      index.lookups.set(key, (found = matchWord(index, word, last, alone, slips)))
    }
    return found
  }
  const best = new Map<number, Candidate>()
  const { reading: weights } = WEIGHTS
  let answered = false
  let codeFound = false
  for (const reading of list) {
    for (const match of matchRows(index, reading.words, find(reading), reading.open).values()) {
      const kind = index.rows[match.row].kind
      let weight = reading.weight * (codeFound ? weights.besideCode : 1)
      let tab: string | undefined
      if (reading.topics) {
        tab = tabFor(kind, reading.topics)
        if (!tab) weight *= weights.topicWithoutTab
        else if (answered) weight *= weights.topicBesideAnswer
      }
      if (reading.kinds?.length) weight *= reading.kinds.includes(kind) ? weights.kindMeant : weights.otherKind
      const known = best.get(match.row)
      const sure = match.sure * weight
      if (!known || sure > known.sure) best.set(match.row, { ...match, sure, reading, weight, tab: tab ?? undefined })
      else if (tab && !known.tab) known.tab = tab
    }
    if (reading.exact && best.size > 0) codeFound = true
    if (reading.note === 'as typed' && reading.words.length > 1) for (const { sure, slips } of best.values()) if (slips === 0 && sure >= weights.answer) answered = true
  }
  return best
}

export function rankRows<Row extends SearchableRow>(index: PreparedIndex<Row>, rawQuery: string, options: RankOptions = {}): RankedRow<Row>[] {
  const { limit = 8, recent = [] } = options
  const query = fold(rawQuery)
  const list = readings(query, /\s$/.test(rawQuery))
  if (list.length === 0) return []

  let found = candidates(index, list, false)
  const pair = turnToTheOther(readPair(index, rawQuery))
  if (found.size === 0 && !pair) found = closest(index, list.find(({ exact }) => !exact)!)
  if (pair) {
    const weight = pair.whole ? WEIGHTS.pair.whole : WEIGHTS.pair.halfTyped
    const reading: Reading = { words: words(query), weight, open: false, note: 'a pair of currencies' }
    // The other currency stays in the list, right under the pair.
    found.set(pair.against.row, { row: pair.against.row, sure: WEIGHTS.pair.halfTyped * weight, slips: 0, field: -1, reading, weight })
    found.set(pair.base, { row: pair.base, sure: weight, slips: 0, field: -1, reading, weight, against: pair.against })
  }

  let cleanest = 0
  for (const { sure, slips } of found.values()) if (slips === 0 && sure > cleanest) cleanest = sure

  const scored = [...found.values()].map((candidate) => {
    const sure = candidate.slips > 0 && cleanest >= WEIGHTS.goodMatch ? candidate.sure * WEIGHTS.slipBesideGood : candidate.sure
    const wanted = index.wanted[candidate.row]
    const place = recent.indexOf(index.rows[candidate.row].id)
    const habit = place < 0 ? 1 : 1 + WEIGHTS.habit * (1 - place / Math.max(1, recent.length))
    const forced = candidate.against ? 1 : 0
    return { candidate, sure, wanted, habit, score: forced + sure ** WEIGHTS.sureness * (WEIGHTS.leastWanted + (1 - WEIGHTS.leastWanted) * wanted) * habit }
  })
  scored.sort((a, b) => b.score - a.score || index.rows[a.candidate.row].name.length - index.rows[b.candidate.row].name.length || a.candidate.row - b.candidate.row)

  const floor = scored.length > 0 ? Math.min(1, scored[0].score) * WEIGHTS.noise : 0
  return spread(index, scored.filter(({ score }) => score >= floor), limit).map(({ candidate, sure, wanted, habit, score, spread: share }) => ({
    row: index.rows[candidate.row],
    ...(candidate.tab ? { tab: candidate.tab } : {}),
    ...(candidate.against ? { against: { code: candidate.against.code, row: index.rows[candidate.against.row] } } : {}),
    parts: {
      reading: `${candidate.reading.words.join(' ')} (${candidate.reading.note})`,
      field: candidate.field < 0 ? 'currency' : `${index.fields[candidate.field].type} "${index.fields[candidate.field].text}"`,
      sure,
      slips: candidate.slips,
      wanted,
      habit,
      spread: share,
      score,
    },
  }))
}

/** Nothing matched every word: one more slip per word, then every word but one. */
function closest(index: PreparedIndex, asTyped: Reading): Map<number, Candidate> {
  const looser = candidates(index, [asTyped], true)
  if (looser.size > 0 || asTyped.words.length === 1) return looser
  // One word may be left out, the commoner the better, when the others are a whole name or its first word:
  // "nvidia amd" finds both, "barrick gold" finds Barrick Mining, "red bull" finds nothing.
  const rarity = asTyped.words.map((word) => Math.log(1 + index.rows.length / (1 + rowsWith(index, word))))
  const total = rarity.reduce((sum, value) => sum + value, 0)
  const without = asTyped.words.map((_, i): Reading => ({
    words: asTyped.words.filter((_, at) => at !== i),
    weight: 1 - rarity[i] / total,
    open: false,
    note: `without "${asTyped.words[i]}"`,
  }))
  const found = candidates(index, without, false)
  for (const [row, match] of found) {
    if (match.slips > 0 || match.sure / match.weight < WEIGHTS.wholeName) found.delete(row)
    else match.sure *= WEIGHTS.reading.withoutOneWord
  }
  return found
}

function rowsWith(index: PreparedIndex, word: string): number {
  const term = firstAtOrAfter(index.terms, word)
  return index.terms[term] === word ? index.postings[term].length : 0
}

type Scored = { candidate: Candidate; sure: number; wanted: number; habit: number; score: number }

/** Takes the best row each time, each kind a little less the more of it is already there. */
function spread(index: PreparedIndex, scored: readonly Scored[], limit: number): Array<Scored & { spread: number }> {
  // A row this far down cannot reach the list, whatever the kinds above it.
  const pool = scored.slice(0, 400)
  const queues = new Map<string, Scored[]>()
  for (const entry of pool) {
    const kind = index.rows[entry.candidate.row].kind
    const queue = queues.get(kind)
    if (queue) queue.push(entry)
    else queues.set(kind, [entry])
  }
  const taken = new Map<string, number>()
  const out: Array<Scored & { spread: number }> = []
  while (out.length < limit) {
    let pick: { kind: string; value: number; share: number } | null = null
    for (const [kind, queue] of queues) {
      const n = taken.get(kind) ?? 0
      if (n >= queue.length) continue
      const share = WEIGHTS.sameKind ** Math.min(3, n)
      const value = queue[n].score * share
      if (!pick || value > pick.value) pick = { kind, value, share }
    }
    if (!pick) break
    const n = taken.get(pick.kind) ?? 0
    out.push({ ...queues.get(pick.kind)![n], spread: pick.share })
    taken.set(pick.kind, n + 1)
  }
  return out
}

/** Why the rows of a query rank where they do, one line each. For the console and the tests. */
export function explainRanking<Row extends SearchableRow>(index: PreparedIndex<Row>, query: string, options: RankOptions = {}): string {
  return rankRows(index, query, options)
    .map(({ row, tab, against, parts }, i) =>
      [
        `${i + 1}. ${row.name} [${row.id}]${against ? ` against ${against.code}` : ''}${tab ? ` → ${tab}` : ''}`,
        `score ${parts.score.toFixed(3)} = sure ${parts.sure.toFixed(2)}^${WEIGHTS.sureness} × wanted ${parts.wanted.toFixed(2)}`,
        parts.slips > 0 ? `slips ${parts.slips.toFixed(1)}` : null,
        parts.habit > 1 ? `opened lately ×${parts.habit.toFixed(2)}` : null,
        parts.spread < 1 ? `same kind above ×${parts.spread.toFixed(2)}` : null,
        `read as ${parts.reading}`,
        `met ${parts.field}`,
      ].filter(Boolean).join(' · '),
    )
    .join('\n')
}
