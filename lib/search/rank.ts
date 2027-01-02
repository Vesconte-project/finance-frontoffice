import { ADDS_NOTHING, ASKED_OF_A_COUNTRY, COMPANY_FORMS, KIND_WORDS, SAME_WORD, TOPICS } from './vocabulary'
import { COMPANY_NAMES, COUNTRY_ADJECTIVES, COUNTRY_NAMES, EURO_AREA_NAMES, THING_NAMES } from './other-names'
import { displayNames, moneyWord } from './spoken-names'
import { FINGER_SLIP, bitCount, fold, isJoining, letterMask, typingDistance, words } from './text'
import { WEIGHTS } from './weights'

/**
 * Which rows a query should bring up, and in what order.
 *
 *   score = how sure the match is × how wanted the row is
 *
 * How sure: each typed word finds words of the index (whole, half typed, inside,
 * or mistyped); a row is judged by its best field: whether that is the whole name,
 * its start or a word inside. How wanted: the row's `rank` in the index. Rows that
 * score the same keep the order of their codes. Every number is in weights.ts.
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
  exchange?: string | null
  /** The venue as the row shows it, when it is not the exchange's own name. */
  venue?: string | null
  legalName?: string
  displayName?: string
  siblingSymbols?: readonly string[]
}

/* Slips allowed by the length of the word, as Algolia does; a four-letter word forgives only a finger's slip. */
const TYPO_LETTERS = { finger: 4, one: 5, long: 6, two: 8 } as const
const INSIDE_LETTERS = { typed: 4, before: 3 } as const
const MAX_WORDS = 8
/* A code typed in full is never lower than this place. */
const CODE_WITHIN = 3
const KEPT_LOOKUPS = 60
/* Rows prepared between two pauses. */
const ROWS_A_STEP = 16

/* ---- The prepared index ---- */

type FieldType = keyof typeof WEIGHTS.field

/** Where a term stands in a field: its first word, and how many of the field's words it is (none for a joining word or a legal form). `past`: the letters before the last of them. */
type Posting = { field: number; at: number; span: number; past: number; quality: number }

/** `size`: the words that carry the name; `length`: all of them but "&". */
type Field = { row: number; type: FieldType; size: number; length: number; text: string }

type Money = { row: number; code: string }

/** Who goes by one name of money, and how surely. More than one only where neither the names nor the ranks choose: "krone" is Danish and Norwegian. */
type Named = { claim: number; rank: number; owners: Money[] }

/** What gives money a name, the surer first: the index's own names and code; the last word of a longer name ("Australian dollar"), or a name in another language. */
const CLAIM = { index: 2, lent: 1 } as const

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
  /** Every whole name of a currency, and the word for its money. */
  money: Map<string, Named>
  /** The code of every currency and coin, and of a commodity from three letters, and whether it is a currency's. */
  codes: Map<string, boolean>
  /** The words for the money of each currency, by row: "dollar", "dolar". */
  moneyWords: Map<number, ReadonlySet<string>>
  kinds: Set<string>
  /** Each row's own names, a space before every word. */
  names: string[]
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

/* What people write between the two sides of a pair. */
const BETWEEN_PAIR = new Set(['to', 'vs', 'versus', 'in', 'em', 'para', 'a', '&'])

const isCode = (type: FieldType) => type === 'code' || type === 'otherCode'
const isOtherName = (type: FieldType) => type === 'alias' || type === 'lent'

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

/** The whole index at once. */
export function prepare<Row extends SearchableRow>(rows: readonly Row[]): PreparedIndex<Row> {
  const steps = prepareSteps(rows)
  for (;;) {
    const step = steps.next()
    if (step.done) return step.value
  }
}

/** The same work in short steps, so whoever runs it can let the page breathe between them. */
export function* prepareSteps<Row extends SearchableRow>(rows: readonly Row[]): Generator<void, PreparedIndex<Row>, void> {
  const byTerm = new Map<string, Posting[]>()
  const fields: Field[] = []
  const money = new Map<string, Named>(), codes = new Map<string, boolean>()
  const moneyWords = new Map<number, ReadonlySet<string>>()
  const translated = new Map<string, ReadonlySet<string>>()
  const nameMoney = (name: string, claim: number, rank: number, owner: Money) => {
    const known = money.get(name)
    if (!known || claim > known.claim || (claim === known.claim && rank < known.rank)) money.set(name, { claim, rank, owners: [owner] })
    else if (claim === known.claim && rank === known.rank && !known.owners.some(({ row }) => row === owner.row)) known.owners.push(owner)
  }
  const nameTexts: string[] = []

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
    fields.push({ row, type, size: strong.length, length: all.filter((word) => word !== '&').length, text: folded })
    let at = 0
    const seen: string[] = []
    all.forEach((word, i) => {
      if (!only && isWeak(all, i, listing)) {
        if (word !== '&') post(word, { field, at, span: 0, past: 0, quality: WEIGHTS.word.small })
        return
      }
      post(word, { field, at, span: 1, past: 0, quality: 1 })
      if (type === 'name' || isOtherName(type) || type === 'subject') {
        for (const other of sameWords.get(word) ?? []) {
          if (other !== word) post(other, { field, at, span: 1, past: 0, quality: WEIGHTS.word.sameMeaning })
        }
      }
      // "JP Morgan" is also typed "jpmorgan", "S&P 500" "sp500".
      let joined = word
      for (let back = 1; back <= 2 && back <= seen.length; back += 1) {
        joined = seen[seen.length - back] + joined
        post(joined, { field, at: at - back, span: back + 1, past: joined.length - word.length, quality: 1 })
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
    const names = [...new Set([...displayNames('region', row.code).map(({ name }) => name), ...(COUNTRY_NAMES[row.code] ?? []), row.code.toLowerCase()])].filter((name) => name !== own)
    countryNames.set(row.id, names)
    const place = { code: row.code.toLowerCase(), names: [own, ...names, ...(COUNTRY_ADJECTIVES[row.code] ?? [])] }
    // Two letters are a country only in "US": "de" and "no" are words.
    for (const name of [own, ...names]) if (name.length > 2 || name === 'us' || name === 'uk') addPhrase(places, name, place)
    yield
  }

  for (const [r, row] of rows.entries()) {
    if (r % ROWS_A_STEP === 0) yield
    const listing = row.kind === 'company' || row.kind === 'fund'
    if (row.code) {
      const compact = fold(row.code).replace(/ /g, '')
      addField(r, 'code', compact)
      // The code without its venue or class: "NOVO-B" in NOVO-B.CO, "BRK" in BRK.B.
      const local = fold(row.code.replace(/[.-][^.-]*$/, '')).replace(/ /g, '')
      if (local !== compact && local.length > 1) addField(r, 'otherCode', local)
    }
    for (const sibling of row.siblingSymbols ?? []) {
      if (sibling !== row.code) addField(r, 'otherCode', fold(sibling).replace(/ /g, ''))
    }

    const names = [...new Set([row.name, row.displayName, row.legalName].flatMap((name) => (name ? [fold(name)] : [])))]
    for (const name of names) addField(r, 'name', name, listing)
    nameTexts.push(` ${names.join(' ')}`)
    const cores = names.map((name) => core(name, listing))
    const own = new Set(cores.map((name) => name.join(' ')))

    // Its names in the index, then the ones our vocabulary lends it.
    const given = new Set((row.aliases ?? []).map(fold)), aliases = new Set(given)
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
      const owner = { row: r, code: row.code }, rank = row.rank ?? Infinity, spoken = displayNames('currency', row.code)
      for (const { name } of spoken) aliases.add(name)
      const english = new Set(names.map((name) => moneyWord({ name, language: 'en' })))
      const elsewhere = new Set(spoken.map(moneyWord).filter((word) => !english.has(word)))
      moneyWords.set(r, new Set([...english, ...elsewhere]))
      for (const name of [row.code.toLowerCase(), ...own, ...given]) if (name) nameMoney(name, CLAIM.index, rank, owner)
      for (const name of [...aliases, ...english]) if (name) nameMoney(name, CLAIM.lent, rank, owner)
      for (const word of elsewhere) translated.set(word, new Set([...translated.get(word) ?? [], ...english]))
    }
    // Two letters are a commodity's code on its market, and an ending or a small word elsewhere: "CS.PA", "le dollar".
    const traded = row.kind === 'crypto' || (row.kind === 'commodity' && (row.code?.length ?? 0) > 2)
    if (traded && row.code) nameMoney(row.code.toLowerCase(), CLAIM.index, row.rank ?? Infinity, { row: r, code: row.code })
    if ((row.kind === 'currency' || traded) && row.code) { const code = row.code.toLowerCase(); codes.set(code, row.kind === 'currency' || (codes.get(code) ?? false)) }
    for (const alias of aliases) if (alias && !own.has(alias)) addField(r, given.has(alias) ? 'alias' : 'lent', alias)
    for (const subject of subjects) if (!own.has(subject) && !aliases.has(subject)) addField(r, 'subject', subject)

    if (row.exchange) addField(r, 'venue', fold(row.exchange))
    if (row.venue && row.venue !== row.exchange) addField(r, 'venue', fold(row.venue))
  }

  // "Dólar" is whoever goes by "dollar" alone; "coroa" is all that go by "krona", "krone" or "koruna".
  for (const [word, english] of translated) {
    if (money.has(word)) continue
    for (const { row, code } of [...english].flatMap((one) => money.get(one)?.owners ?? [])) nameMoney(word, CLAIM.lent, rows[row].rank ?? Infinity, { row, code })
  }
  // "dollar", "real", "peso": the word alone is the currency that has the best claim to it.
  for (const word of new Set([...moneyWords.values()].flatMap((all) => [...all]))) for (const { row } of money.get(word)?.owners ?? []) addField(row, 'lent', word)

  yield
  const terms = [...byTerm.keys()].sort()
  yield
  const postings = terms.map((term) => byTerm.get(term)!)
  yield
  const masks = Int32Array.from(terms, letterMask)
  yield
  const which = (test: (posting: Posting) => boolean) => Int32Array.from(terms.keys()).filter((term) => postings[term].some(test))
  const slippable = which((posting) => !isCode(fields[posting.field].type))
  yield
  const openable = which((posting) => posting.span <= 1 && fields[posting.field].type === 'name')
  yield
  return {
    rows,
    terms,
    masks,
    lengths: Uint8Array.from(terms, (term) => Math.min(255, term.length)),
    postings,
    slippable,
    openable,
    lookups: new Map(),
    fields,
    wanted: Float64Array.from(rows, wantedShare),
    money,
    codes,
    moneyWords,
    kinds: new Set(rows.map(({ kind }) => kind)),
    names: nameTexts,
  }
}

/* ---- One typed word against the index ---- */

type TermMatch = { term: number; quality: number; how: 'whole word' | 'start of' | 'inside' | 'mistyped'; slips: number; changed?: boolean }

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

/* Beside other words a short one may miss a letter too: "luis vuitton". */
function slipsAllowed(word: string, alone: boolean): number {
  if (/\d/.test(word) || word.length < TYPO_LETTERS.finger) return 0
  return word.length >= TYPO_LETTERS.two ? 2 : word.length >= TYPO_LETTERS.one || !alone ? 1 : FINGER_SLIP
}

/** The last letter typed is where the beginning of the other word ends, or was swapped with the one before. */
function endsAlike(word: string, other: string, length: number): boolean {
  const [before, last] = [word[word.length - 2], word[word.length - 1]]
  return other[length - 1] === last || (other[length - 1] === before && other[length - 2] === last)
}

function wholeWord(index: PreparedIndex, word: string): TermMatch[] {
  const term = firstAtOrAfter(index.terms, word)
  return index.terms[term] === word ? [{ term, quality: WEIGHTS.word.whole, how: 'whole word', slips: 0 }] : []
}

/** "soft" in Microsoft, "flix" in Netflix: the last part of a compound name, with a part before it. */
function lastPart(index: PreparedIndex, word: string): TermMatch[] {
  if (word.length < INSIDE_LETTERS.typed) return []
  return [...index.openable].flatMap((term): TermMatch[] => index.lengths[term] >= word.length + INSIDE_LETTERS.before && index.terms[term].endsWith(word)
    ? [{ term, quality: WEIGHTS.word.inside, how: 'inside', slips: 0 }]
    : [])
}

function matchWord(index: PreparedIndex, word: string, last: boolean, alone: boolean): TermMatch[] {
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
      how: whole ? 'whole word' : 'start of',
      slips: 0,
    })
  }
  const limit = slipsAllowed(word, alone)
  if (limit > 0) {
    const mask = letterMask(word)
    const short = word.length < TYPO_LETTERS.long
    const missing = Math.ceil(limit)
    const shortest = word.length - missing
    for (const term of index.slippable) {
      if (lengths[term] < shortest || bitCount(mask & ~masks[term]) > missing) continue
      const other = terms[term]
      if (other.startsWith(word)) continue
      // A wrong first letter is believed in a long word, from the key beside it.
      const right = other[0] === word[0] || (other[0] === word[1] && other[1] === word[0])
      if (!right && short) continue
      const near = typingDistance(word, other, right ? limit : FINGER_SLIP)
      if (!near) continue
      const changed = short && ((mask & ~masks[term]) !== 0 || (near.length === word.length && near.cost > FINGER_SLIP))
      const complete = near.length === other.length
      // Not whole yet: only in a long word, and its last letter has to agree, or it is the start of another word ("login" is not Logitech).
      if (!complete && (short || !right || !endsAlike(word, other, near.length))) continue
      // Four letters forgive a letter left out ("luis"), not one changed ("novo", Nova).
      if (changed && word.length < TYPO_LETTERS.one) continue
      found.push({
        term,
        quality: (complete ? weights.whole : last ? weights.halfTyped : weights.cutShort) * (1 - weights.slip * near.cost),
        how: 'mistyped',
        slips: near.cost,
        changed,
      })
    }
  }
  return found
}

/* ---- One reading of the query against the rows ---- */

/** `places` has a bit for each position of the field the word was met at, as well. */
type FieldHit = { quality: number; places: number; span: number; how: TermMatch['how']; slips: number }

/** `whole`: the words are all of a name, not only its start. */
type Match = { row: number; sure: number; slips: number; field: number; whole: boolean }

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
    const short = typed.length === 1 && typed[j].length <= 2
    for (const { term, quality, how, slips, changed } of terms) {
      for (const posting of postings[term]) {
        const field = fields[posting.field]
        if (before && !before.has(field.row)) continue
        // One or two letters only begin a name or a code; otherwise they are in everything.
        if (short && how !== 'whole word' && (posting.at > 0 && letter || field.type === 'place' || field.type === 'subject' || isOtherName(field.type))) continue
        // A changed letter makes a short word another word ("beer" is not beef), unless it is all of a row's own name ("adobi").
        if (changed && typed.length === 1 && (field.type !== 'name' || field.size > 1 || posting.quality === WEIGHTS.word.sameMeaning)) continue
        if (how === 'inside' && (field.type !== 'name' || posting.span > 1)) continue
        // A code one letter off is another code, and one that more words follow is typed in full.
        if (isCode(field.type) && (slips > 0 || (how !== 'whole word' && j < typed.length - 1))) continue
        // "braz" is the start of "brazilian", not yet of "brazilianreal".
        if (posting.past > 0 && how !== 'whole word' && typed[j].length <= posting.past) continue
        const value = quality * posting.quality
        const known = hits.get(posting.field)
        // A lone letter is itself before it is the start of a word: the "b" of "class b" is not that of "berkshire".
        const itself = letter ? Number(how === 'whole word') - Number(known?.how === 'whole word') : 0
        if (!known || itself > 0 || (itself === 0 && (value > known.quality || (value === known.quality && posting.span > known.span)))) {
          hits.set(posting.field, { quality: value, places: 1 << posting.at, span: posting.span, how, slips })
        } else if (itself === 0 && value === known.quality && posting.span === known.span) known.places |= 1 << posting.at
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
      const judged = judgeField(index, f, typed, perWord, perRow, total, lastOpen)
      if (!judged) continue
      const { sure, slips, whole } = judged
      const known = best.get(field.row)
      if (!known || sure > known.sure) best.set(field.row, { row: field.row, sure, slips, field: f, whole })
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
  lastOpen: boolean,
): { sure: number; slips: number; whole: boolean } | null {
  const field = index.fields[f]
  const { shape } = WEIGHTS
  let quality = 0
  let slips = 0
  let size = 0
  let used = 0
  let met = 0
  let whole = true
  let start = false
  let clean = false
  let finished = true
  let inOrder = true
  // The positions the next word may have to follow the ones before it.
  let next = -1
  for (let j = 0; j < typed.length; j += 1) {
    const part = typed[j].length / total
    const hit = perWord[j].get(f)
    if (!hit) {
      const other = perRow[j].get(field.row)!
      quality += part * other.quality
      slips += other.slips
      if (other.slips === 0) clean = true
      continue
    }
    quality += part * hit.quality
    slips += hit.slips
    // A word typed twice needs two places: "short vix short term".
    const free = hit.places & ~used
    used |= (free & -free) * ((1 << hit.span) - 1)
    if (free || hit.span === 0) size += hit.span
    if (hit.quality >= WEIGHTS.word.small) met += 1
    if (hit.slips === 0) clean = true
    if (hit.how !== 'whole word') {
      whole = false
      if (j < typed.length - 1 || !lastOpen) finished = false
    }
    if (hit.places & 1 && hit.how !== 'inside') start = true
    if ((hit.places & next) === 0) inOrder = false
    next = (hit.places & next || hit.places) << hit.span
  }
  // A slip alone is believed at the start of a name; further in, only in a long word.
  if (slips > WEIGHTS.slipsInside * total && !clean && !start) return null
  const all = size >= field.size
  const code = isCode(field.type)
  const begun = all && start && finished && inOrder
  // Half of another name says little. Not so for the everyday word of a thing: "petrole" is oil.
  const everyday = begun && typed.length === 1 && isOtherName(field.type) && index.rows[field.row].kind !== 'company'
  const part = !(all && whole) && !everyday && (isOtherName(field.type) || field.type === 'subject') ? WEIGHTS.partOfAlias : 1
  // To the letter, legal form and all, or without what people leave out.
  if (whole && inOrder && met === typed.length && met === field.length) quality = 1
  const place = all && whole ? (met >= field.length ? 1 : shape.withoutForm) : code ? WEIGHTS.codeStart : begun ? shape.begun : start ? shape.start : shape.inside
  return { sure: quality * place * (inOrder ? 1 : shape.otherOrder) * WEIGHTS.field[field.type].alone * part, slips, whole: all && whole }
}

/* ---- Readings: what the words could mean ---- */

type Reading = {
  words: string[]
  weight: number
  /** The last word may still be being typed. */
  open: boolean
  /** Only a whole word will do: a code written with its mark. */
  exact?: boolean
  /** Only the end of a longer word: read when no word begins so. */
  inside?: boolean
  /** Only for a row these words name: all of a name, or its first word in full. */
  named?: boolean
  /** Only for a row of its `kinds`, whatever else has the name. */
  strict?: boolean
  /** Only read when the words as typed find nothing. */
  fallback?: boolean
  /** Everything typed is in it, so a row that answers it answers the whole query. */
  complete?: boolean
  /** What the second word asks about, and the word as typed. */
  topics?: string[]
  second?: string
  kinds?: readonly string[]
  note: string
}

const topicWords = new Map<string, string[]>()
for (const [topic, { words: list }] of Object.entries(TOPICS)) {
  for (const word of list) topicWords.set(word, [...(topicWords.get(word) ?? []), topic])
}
const secondWords = [...new Set([...topicWords.keys(), ...Object.keys(KIND_WORDS)])].sort()

const isSecondWord = (word: string) => topicWords.has(word) || Object.hasOwn(KIND_WORDS, word)

/** The topic or kind a word stands for. A legal form or a joining word is never the start of one: "inc" is not "income". */
function secondWord(word: string, last: boolean, known: (word: string) => boolean): string | null {
  if (isSecondWord(word)) return word
  if (word.length < 3 || isJoining(word) || COMPANY_FORMS.has(word)) return null
  if (last) {
    const from = firstAtOrAfter(secondWords, word)
    if (secondWords[from]?.startsWith(word)) return secondWords[from]
  }
  // A word of the index is itself, not a slip: "shake" is not "share".
  if (word.length < 5 || known(word)) return null
  return secondWords.find((other) => {
    const distance = other.length >= word.length - 1 ? typingDistance(word, other, 1) : null
    return distance !== null && (last || distance.length === other.length)
  }) ?? null
}

/** The first list that is not empty. */
const firstOf = (...lists: string[][]) => lists.find((list) => list.length > 0) ?? []

const carries = (word: string) => !isJoining(word) && !COMPANY_FORMS.has(word)

const isKind = (word: string) => Object.hasOwn(KIND_WORDS, word)
const isFiller = (word: string) => ADDS_NOTHING.has(word)

function readings(query: string, ended: boolean, known: (word: string) => boolean, begun: (word: string) => boolean): Reading[] {
  const all = words(query).filter((word) => word !== '&').slice(0, MAX_WORDS)
  if (all.length === 0) return []
  const { reading } = WEIGHTS
  const main = firstOf(all.filter(carries), all)
  const list: Reading[] = []
  // A word left out may still have said which kind is meant: "gold etf", "best gold etf".
  const read = (left: string[], weight: number, note: string, more: Partial<Reading> = {}) => {
    const kind = all.find((word) => isKind(word) && !left.includes(word))
    // "best etf": what is left says nothing by itself.
    if (left.length === 0 || ((left.length < main.length || kind) && left.every(isFiller))) return
    list.push({ words: left, weight, note, open: !ended && left[left.length - 1] === all[all.length - 1], ...(kind ? { kinds: KIND_WORDS[kind] } : {}), ...more })
  }
  // "brk-a", "sap.de": a code written with its mark.
  const compact = all.join('')
  if (all.length > 1 && compact.length <= 8) list.push({ words: [compact], weight: 1, open: false, exact: true, note: 'one code' })
  list.push({ words: all, weight: 1, open: !ended, complete: true, note: 'as typed' })
  if (main.length < all.length) read(main, reading.withoutForms, 'without the small words', { complete: true })
  const useful = main.filter((word) => !isFiller(word))
  // "best buy earnings date": when only the question is left, it has to be a name itself ("gdp per capita") or say which fund ("best dividend etf").
  if (useful.length < main.length) read(useful, reading.withoutFiller, 'without the words that add nothing', { fallback: true, named: !all.some(isKind) && useful.every(isSecondWord) })

  if (all.length === 1) list.push({ words: all, weight: 1, open: false, inside: true, fallback: true, note: 'the end of a longer word' })

  // "sales force": side by side, when a word of the index begins so. Lone letters are a code, read above.
  for (let i = 0; i + 1 < all.length; i += 1) {
    const both = all[i] + all[i + 1]
    if (all[i].length < 2 || all[i + 1].length < 2 || !begun(both)) continue
    const joined = [...all.slice(0, i), both, ...all.slice(i + 2)]
    list.push({ words: joined, weight: reading.joined, open: !ended, complete: true, note: 'two words as one' })
  }
  // What is left of the query when one word says what about it, or which kind.
  all.forEach((word, i) => {
    const second = secondWord(word, i === all.length - 1 && !ended, known)
    if (!second) return
    const rest = all.filter((other, at) => at !== i && !isJoining(other))
    const topics = topicWords.get(second)
    if (topics) read(rest, reading.topic, `"${second}" says what about it`, { topics, second: word, named: rest.some((other) => topicWords.has(other)) })
    else read(rest, 1, `"${second}" names the kind`, { kinds: KIND_WORDS[second] })
  })
  // "price level spain", "portugal gas". One word alone needs the country's whole name: "us gas" is the fund first.
  const said = all.filter((word) => !isJoining(word))
  for (const [topic, phrases] of Object.entries(ASKED_OF_A_COUNTRY)) for (const phrase of phrases) {
    const at = said.findIndex((_, i) => phrase.every((word, n) => said[i + n] === word))
    if (at >= 0) read(said.filter((word, i) => (i < at || i >= at + phrase.length) && !isFiller(word)), reading.topic, `"${phrase.join(' ')}" of a country`, { topics: [topic], second: phrase[0], named: phrase.length === 1, kinds: ['country'], strict: true })
  }
  return list
}

/** "euros", "dolares", "reais" too. */
function moneyNamed(index: PreparedIndex, name: string): readonly Money[] {
  return (index.money.get(name) ?? index.money.get(name.replace(/ais$/, 'al').replace(/(?<=r)es$|s$/, '')))?.owners ?? []
}

type Pair = { base: Money; against: Money }

/** "dogeusd": every way to part one word into two codes, one of them a currency's. A word of the index, or the start of one, is itself. */
function codesIn({ codes, terms }: PreparedIndex, word: string): string[][] {
  if (terms[firstAtOrAfter(terms, word)]?.startsWith(word)) return []
  return Array.from({ length: Math.max(0, word.length - 1) }, (_, i) => [word.slice(0, i + 1), word.slice(i + 1)]).filter(([first, second]) => codes.has(first) && codes.has(second) && (codes.get(first) || codes.get(second)))
}

/**
 * "eurusd", "eur/usd", "usd to eur", "euro dollar". The dollar is what the others are quoted in, so a pair with it is the other
 * currency's page; so is a pair with a word that several go by, one pair for each. "Kiwi dollar" is no pair: a dollar is what the kiwi is.
 */
function readPairs(index: PreparedIndex, rawQuery: string): Pair[] {
  const text = fold(rawQuery).replace(/^\d+ /, '').replace(/ x$/, '')
  const compact = /^([a-z]{3})([a-z]{3})$/.exec(text)
  const spoken = words(text).filter((word) => !BETWEEN_PAIR.has(word))
  const splits = spoken.length === 1 ? [...(compact ? [[compact[1], compact[2]]] : []), ...codesIn(index, text)] : spoken.slice(1).map((_, i) => [spoken.slice(0, i + 1).join(' '), spoken.slice(i + 1).join(' ')])
  for (const [first, second] of splits) {
    const bases = moneyNamed(index, first), others = moneyNamed(index, second)
    if (bases.length === 0 || others.length === 0 || Math.min(bases.length, others.length) > 1) continue
    if (bases.some(({ row }) => index.moneyWords.get(row)?.has(second) || others.some((other) => other.row === row))) continue
    const turned = others.length > 1 || (bases.length === 1 && bases[0].code === 'USD')
    return turned ? others.map((base) => ({ base, against: bases[0] })) : bases.map((base) => ({ base, against: others[0] }))
  }
  return []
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
function candidates(index: PreparedIndex, list: readonly Reading[]): Map<number, Candidate> {
  const find = (reading: Reading) => (word: string, last: boolean, alone: boolean) => {
    if (reading.exact) return wholeWord(index, word)
    if (reading.inside) return lastPart(index, word)
    const key = `${word}|${last}|${alone}`
    let found = index.lookups.get(key)
    if (!found) {
      if (index.lookups.size >= KEPT_LOOKUPS) index.lookups.clear()
      index.lookups.set(key, (found = matchWord(index, word, last, alone)))
    }
    return found
  }
  const best = new Map<number, Candidate>()
  const { reading: weights } = WEIGHTS
  let answered = false
  let clean = false
  for (const reading of list) {
    if (reading.fallback && clean) continue
    const has = reading.kinds?.some((kind) => index.kinds.has(kind))
    for (const match of matchRows(index, reading.words, find(reading), reading.open).values()) {
      const kind = index.rows[match.row].kind
      let weight = reading.weight
      let tab: string | undefined
      if (reading.topics) {
        tab = tabFor(kind, reading.topics)
        // "Realty Income", "Capital One": the word is the row's own name, not a question about it.
        if (index.names[match.row].includes(` ${reading.second}`)) tab = undefined
        else if (!tab) weight *= weights.topicWithoutTab
        else if (answered) weight *= weights.topicBesideAnswer
      }
      const byName = match.slips === 0 && match.sure >= WEIGHTS.wholeName
      if (reading.named && (!byName || isCode(index.fields[match.field].type))) continue
      if (reading.strict && !reading.kinds?.includes(kind)) continue
      if (reading.kinds && !reading.kinds.includes(kind)) {
        // Another kind only by its name: "best gold etf" may still show gold, "crypto market" no stock fund.
        if (has && !byName) continue
        weight *= weights.otherKind
      }
      const known = best.get(match.row)
      const sure = match.sure * weight
      if (!known || sure > known.sure) best.set(match.row, { ...match, sure, reading, weight, tab })
      else if (tab && !known.tab) known.tab = tab
    }
    if (reading.complete) clean ||= [...best.values()].some(({ slips }) => slips === 0)
    if (reading.complete && reading.words.length > 1) for (const { sure, slips } of best.values()) if (slips === 0 && sure >= weights.answer) answered = true
  }
  return best
}

export function rankRows<Row extends SearchableRow>(index: PreparedIndex<Row>, rawQuery: string, options: RankOptions = {}): RankedRow<Row>[] {
  const { limit = 8, recent = [] } = options
  const query = fold(rawQuery)
  const list = readings(query, /\s$/.test(rawQuery), (word) => rowsWith(index, word) > 0, (word) => index.terms[firstAtOrAfter(index.terms, word)]?.startsWith(word) ?? false)
  if (list.length === 0) return []

  let found = candidates(index, list)
  const pairs = readPairs(index, rawQuery)
  if (found.size === 0 && pairs.length === 0) found = closest(index, words(query))
  const paired: Reading = { words: words(query), weight: 1, open: false, note: 'a pair of currencies' }
  // The other currency stays in the list, right under the pair.
  for (const { against } of pairs) found.set(against.row, { row: against.row, sure: WEIGHTS.pairOther, slips: 0, field: -1, whole: true, reading: paired, weight: 1 })
  for (const { base, against } of pairs) found.set(base.row, { row: base.row, sure: 1, slips: 0, field: -1, whole: true, reading: paired, weight: 1, against })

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
  // The same score: a code typed in full first, then by code.
  const codeOf = ({ row }: Candidate) => index.rows[row].code ?? index.rows[row].id
  const byCode = ({ field }: Candidate) => field >= 0 && isCode(index.fields[field].type) ? 0 : 1
  scored.sort(({ candidate: a, score: high }, { candidate: b, score: low }) =>
    Math.abs(low - high) > 1e-9 ? low - high : byCode(a) - byCode(b) || (codeOf(a) < codeOf(b) ? -1 : 1))

  // A code typed in full is always among the first three.
  const compact = query.replace(/ /g, '')
  const exact = scored.findIndex(({ candidate: { row } }) => fold(index.rows[row].code ?? '').replace(/ /g, '') === compact)
  if (exact >= CODE_WITHIN) scored.splice(CODE_WITHIN - 1, 0, ...scored.splice(exact, 1))

  const floor = scored.length > 0 ? Math.min(1, scored[0].score) * (cleanest > 0 ? WEIGHTS.noise : WEIGHTS.noiseAmongSlips) : 0
  return scored.filter(({ score }) => score >= floor).slice(0, limit).map(({ candidate, sure, wanted, habit, score }) => ({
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
      score,
    },
  }))
}

/**
 * Nothing matched every word. First what the question is about, without the words that only ask
 * ("who owns tesla", "nvidia market cap"). Then without one more word, or without all those no
 * row has: "nvidia amd" finds both, "netflix subscribers" Netflix. What is left has to be a
 * name or its first word in full, so "red bull" finds nothing.
 */
function closest(index: PreparedIndex, typed: readonly string[]): Map<number, Candidate> {
  const subject = typed.filter((word) => carries(word) && !isFiller(word) && !isSecondWord(word))
  if (subject.length === 0) return new Map()
  const asked = typed.find((word) => topicWords.has(word))
  const kind = typed.find(isKind)
  const about = { open: false, ...(asked ? { topics: topicWords.get(asked), second: asked } : {}), ...(kind ? { kinds: KIND_WORDS[kind] } : {}) }
  const named = (list: Reading[], sure: (match: Candidate) => boolean) => {
    const found = candidates(index, list.filter((reading) => reading.words.join('').length > 1))
    for (const [row, match] of found) {
      if (sure(match)) match.sure *= WEIGHTS.reading.closest
      else found.delete(row)
    }
    return found
  }
  const byName = (match: Candidate) => match.slips === 0 && match.sure / match.weight >= WEIGHTS.wholeName
  if (subject.length < typed.length) {
    const found = named([{ ...about, words: subject, weight: 1, note: 'what the question is about' }],
      (match) => byName(match) || (match.slips > 0 && match.sure / match.weight >= WEIGHTS.goodMatch))
    if (found.size > 0) return found
  }
  const unknown = subject.filter((word) => rowsWith(index, word) === 0)
  if (unknown.length > 0) {
    const left = subject.filter((word) => !unknown.includes(word))
    return left.length === 0 ? new Map() : named([{ ...about, words: left, weight: 1, note: `without "${unknown.join(' ')}"` }],
      (match) => byName(match) && (match.whole || unknown.length === 1))
  }
  const rarity = subject.map((word) => Math.log(1 + index.rows.length / (1 + rowsWith(index, word))))
  const total = rarity.reduce((sum, value) => sum + value, 0)
  if (subject.length === 1) return new Map()
  // A number is never the word too many: "s&p 500 pe" is not S&P Global.
  return named(subject.flatMap((word, i) => (/^\d+$/.test(word) ? []
    : [{ ...about, words: subject.filter((_, at) => at !== i), weight: 1 - rarity[i] / total, note: `without "${word}"` }])), byName)
}

function rowsWith(index: PreparedIndex, word: string): number {
  const term = firstAtOrAfter(index.terms, word)
  return index.terms[term] === word ? index.postings[term].length : 0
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
        `read as ${parts.reading}`,
        `met ${parts.field}`,
      ].filter(Boolean).join(' · '),
    )
    .join('\n')
}
