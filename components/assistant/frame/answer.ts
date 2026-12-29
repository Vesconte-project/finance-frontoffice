import { UNSEEN } from '../../../lib/assistant/unseen'
import type { Fact } from './protocol'
import {
  AFTER_YEAR, AMOUNT, AMOUNT_AFTER, AND, BEFORE_YEAR, COUNTED, COUNTS, IN, IN_WORDS, LINK, MINUS, MONTHS, NEGATIVE, OF, QUARTER, SHORT_FORM, YEAR_NAME, YEAR_SIGN,
} from './words'

/*
 * Reads the model's text as it arrives and gives back whole sentences to draw as plain
 * text. `[[f1]]` stands for a fact, which the frame writes itself. A sentence with an
 * unknown fact, a number of its own, in digits or in words, a web address or markup is left out
 * whole. A count that the Model Lab's tools state for the question, such as `20 days`, is read
 * with what it counts. What the page can vouch for, it writes itself (`main.ts`).
 */

export type Part = { text: string; bold: boolean } | { fact: Fact }
/** Why text is not drawn. `length` ends the answer. */
export type LeftOut = 'numbers' | 'links' | 'length'
export type Piece = { block: 'paragraph' | 'item'; starts: boolean; parts: Part[] } | LeftOut

const MAX_SENTENCES = 3
const MAX_ITEMS = 6

const rule = (source: string, flags = 'iu') => new RegExp(source, flags)

const DROPPED = new RegExp(String.raw`[${UNSEEN}]|(?!\n|\t)\p{Cc}`, 'gu')
const REFERENCE = /\[\[(f\d{1,5})\]\]/g
const MARKS = /[*`\\]|~~|(?<![\p{L}\p{N}])_+|_+(?![\p{L}\p{N}])/gu
const LIST_MARK = /^\s*(?:[-*•–]|\d{1,2}[.)])\s+/
const MARKUP = /<[\/!a-z]|\]\(|!\[|:\/\/|\bwww\.|\b(?:javascript|mailto):|\bdata:\w+\//i
const ADDRESS = /[\p{L}\p{N}-]{2,}\.\p{L}{2,}|(?<![\p{L}\p{N}])[\p{L}\p{N}]\.(?:com?|org|net|io|ai|me|ly|to|gg|cc)(?!\p{L})/iu

// In the text the rules read, `[[]]` stands for a fact and PERIOD for a period, day or year the facts carry.
const PERIOD = '\uE000'
const LOOSE = String.raw`[\s\p{P}\p{S}]`
const AMOUNT_NEXT = String.raw`(?:${LOOSE}|${LINK})*${AMOUNT_AFTER}`
const CHANGED_FACT = rule([
  String.raw`\]\]${AMOUNT_NEXT}`,
  String.raw`\]\]\s*\(?${NEGATIVE}`,
  String.raw`(?:${AMOUNT}|${MINUS}|[-+±−])${LOOSE}*\[\[`,
  String.raw`(?:(?:^|[^\p{L}\p{N}${PERIOD}\])\s])\s*|\s(?=[–—]\S))[–—]\s*["“(]*\[\[`,
  String.raw`${PERIOD}[\s-]*${AMOUNT_AFTER}`,
].join('|'))
const OTHER_ALPHABET = String.raw`[\p{Script=Cyrillic}\p{Script=Greek}]`
/** What reads as a number without a digit: a currency sign that no fact stands beside, a word or a period in two alphabets, an emoji of a number. */
const LIKE_A_NUMBER = rule(String.raw`\p{Sc}|${OTHER_ALPHABET}\p{M}*${PERIOD}|${PERIOD}(?!${YEAR_SIGN})${OTHER_ALPHABET}|\p{Script=Latin}[\p{L}\p{M}]*${OTHER_ALPHABET}|${OTHER_ALPHABET}[\p{L}\p{M}]*\p{Script=Latin}|[\u20E3\u{1F4AF}\u{1F51F}]`, 'u')

/** Signs of a number that turn into letters when the text is made plain, such as a Roman numeral in one character. */
const ODD_NUMBER = /[\p{Nl}\u3220-\u3229\u3280-\u3289]/u

const FORM = String.raw`(?:10-[KQ]|8-K|6-K|20-F|40-F|11-K)(?:/A)?|DEF 14A`
const START = String.raw`(?<![\p{Script=Latin}\p{N}\p{Sc}]|\p{N}[.,])`
const END = String.raw`(?!\p{N}|[.,]\p{N}|\s*${AMOUNT_AFTER})`
/** The name of a form or of a fact is followed as a value is: by no currency, scale or percent. */
const NAME_END = String.raw`(?![\p{Script=Latin}\p{N}]|[.,]\p{N}|${AMOUNT_NEXT})`
const ORDINAL = String.raw`(?:\.?(?:st|nd|rd|th|er|[eè]re|[eè]?me|e|o|a|°)|\.)?`
const AMOUNT_LIKE = /^\p{Sc}?\d[\d.]*(?:[kmbt]|[mbt]n)$/iu
/** A multiple, such as the one in the name of a fund, is a figure anywhere but in the whole name. */
const MULTIPLE = /^\d[\d.]*x$/iu
const DAY = String.raw`(\d{1,2})${ORDINAL}`
const QUARTERS = rule(String.raw`(?<![\p{L}\p{N}])(?:(?:[QT]([1-4])|([1-4])[QT])(?!\p{L}|\p{N}(?!\p{N}))|([1-4])${ORDINAL}[\s-]+${QUARTER}(?!\p{L}))|(?<!\p{N})([1-4])\s*(?:四半期|季度|분기)`, 'giu')
const DAYS = MONTHS.map((month) => rule(String.raw`${month}\s+${DAY}${END}|(?<!\p{N}|\p{N}[.,])${DAY}\s+(?:${OF}\s+)?${month}`, 'giu'))
const CJK_DAY = /(?<!\p{N})(\d{1,2})\s?[月월]\s?(\d{1,2})\s?[日일]/gu
const SHORT_YEAR = rule(String.raw`(?:(?<!\p{L})FY\s?'?|${PERIOD}(?:\s?')?)(\d{4}|\d{2})(?!\p{N}|[.,]\p{N})`, 'giu')

/** A count that the Lab's tools state: nothing before or after it that makes it an amount, a decimal or a change. */
const TEST_COUNTS = Object.entries(COUNTED).map(([kind, words]) =>
  [kind, rule(String.raw`(?<![\p{Script=Latin}\p{N}\p{Sc}\p{Sm}\-–−~]|\p{N}[.,]|(?:\p{Sc}|${MINUS})\s)(${COUNTS})[\s-]?${words}(?!${AMOUNT_NEXT})`, 'giu')] as const)

const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
/** What a name opens with, a word at a time: "Five" and "Five Below" of "Five Below, Inc.". */
const openings = (name: string) => [...name.matchAll(/(?<=[^\s,])(?=[\s,]+\S)/g)].map(({ index }) => name.slice(0, index))
const among = (values: string[]) => [...new Set(values)].sort((a, b) => b.length - a.length).map(escape).join('|')

const SPELLED = rule(IN_WORDS)
/** The length of time in the name of a figure, such as the one in `Debt due in the next 12 months`. */
const lengthsIn = (label: string) => [...label.matchAll(/(?<!\p{N})(\d{1,4}) (day|month|year)s?(?!\p{L})/giu)].map(([, number, kind]) => `${Number(number)} ${kind.toLowerCase()}s`)

/** Whether a name that reads as an amount ("3M") stands where a name does: it opens what is said, owns something, or is what something is of. */
const namedAt = (text: string, at: number, name: string) => /(?:^|[.;:,(–—]\s*|(?<!\p{L})the\s+)$/iu.test(text.slice(0, at))
  || /^['’]s/.test(text.slice(at + name.length))
  || (rule(String.raw`(?<!\p{L})${OF}\s+$`).test(text.slice(0, at)) && /^\s+\p{L}/u.test(text.slice(at + name.length)))

/** The text with every name, period and day that the page or the facts carry taken out. */
function withoutKnown(text: string, facts: Fact[], names: string[], stated: ReadonlySet<string>): string {
  const take = (from: string, values: string[], place: string, end: string) =>
    values.length ? from.replace(rule(`${START}(?:${among(values)})${end}`, 'giu'), place) : from
  const digits = (values: string[]) => values.filter((value) => /\p{N}/u.test(value))

  const days = new Set(facts.flatMap((fact) => `${fact.period} ${fact.periodEnd}`.match(/(?<!\d)\d{4}-\d\d-\d\d(?!\d)/g) ?? []).map((date) => date.slice(5)))
  const isDay = (month: number, day: string) => days.has(`${String(month).padStart(2, '0')}-${day.padStart(2, '0')}`)
  const quarters = new Set(facts.flatMap((fact) => /(?<!\p{L})Q([1-4])(?!\d)/u.exec(fact.period)?.[1] ?? []))
  const years = [...new Set(facts.flatMap((fact) => `${fact.period} ${fact.periodEnd}`.match(/(?<!\d)(?:19|20)\d\d(?!\d)/g) ?? []))]

  // A name counts as it is written: whole, and by any word of it that has letters. One that reads as an amount ("3M") has to open the name.
  const words = names.flatMap((name) => name.split(/[\s,]+/).filter((part, index) => /\p{L}/u.test(part) && !MULTIPLE.test(part) && (!index || !AMOUNT_LIKE.test(part))))
  const whole = [...names, ...names.flatMap(openings).filter((name) => /\s/.test(name))]
  const own = [...whole, ...words, ...facts.map((fact) => fact.ticker)].filter((name) => /\p{N}|\p{L}\.\p{L}/u.test(name) || (whole.includes(name) && SPELLED.test(name)))
  const named = rule(String.raw`(?<![\p{L}\p{N}\p{Sc}.,@/-])(?:${among(own)})(?![\p{L}\p{N}@/]|\.[\p{L}\p{N}])${END}`, 'gu')
  let left = own.length ? text.replace(named, (name, at: number) => AMOUNT_LIKE.test(name) && !namedAt(text, at, name) ? name : 'name') : text
  if (stated.size) for (const [kind, written] of TEST_COUNTS) {
    left = left.replace(written, (whole, numbers: string) => numbers.match(/\d+/g)!.every((number) => stated.has(`${Number(number)} ${kind}`)) ? 'name' : whole)
  }
  left = take(left, facts.map((fact) => fact.label).filter((label) => /\p{N}/u.test(label) || SPELLED.test(label)), 'name', NAME_END)
  left = left.replace(rule(`${START}(?:${FORM})s?${NAME_END}`, 'gu'), 'name')
  left = take(left, digits(facts.flatMap((fact) => [fact.period, fact.periodEnd])), PERIOD, `(?!\\p{L})${END}`)
  left = left.replace(QUARTERS, (whole, ...found) => quarters.has(found.slice(0, 4).find(Boolean)) ? PERIOD : whole)
  DAYS.forEach((month, index) => {
    left = left.replace(month, (whole, after, before) => isDay(index + 1, after ?? before) ? PERIOD : whole)
  })
  left = left.replace(CJK_DAY, (whole, month, day) => isDay(Number(month), day) ? PERIOD : whole)
  left = left.replace(SHORT_YEAR, (whole, year) => years.some((known) => known.endsWith(year)) ? PERIOD : whole)
  if (!years.length) return left

  const year = `(?:${years.join('|')})(?!\\p{N}|[.,]\\p{N})`
  const labels = among(facts.map((fact) => fact.label).filter(Boolean))
  const ends = String.raw`(?=\s*(?:$|[–—]|['’]s|\[\[|${PERIOD}|name|\p{P}(?![\p{L}\p{N}])|${AFTER_YEAR}|(?:${labels})(?!\p{L})))`
  const asPeriod = rule([
    String.raw`(?<![\p{N}\p{Sc}]|\p{N}[.,])${year}(?=\s?${YEAR_SIGN})`,
    String.raw`(?<=(?:${YEAR_NAME}|${PERIOD})\s*(?:${OF}\s*)?)${year}`,
    String.raw`(?<=${PERIOD}\s*${AND}\s*)${year}`,
    String.raw`(?<=(?:^|[.,;:(–—]\s*)${IN}\s+)${year}`,
    String.raw`(?<=(?:^|[.(,;:–—]|${BEFORE_YEAR})\s*)${year}${ends}`,
  ].join('|'), 'giu')
  for (let before = ''; before !== left;) {
    before = left
    left = left.replace(asPeriod, PERIOD)
  }
  return left
}

function readSentence(sentence: string, facts: ReadonlyMap<string, Fact>, names: string[], stated: ReadonlySet<string>): Part[] | LeftOut {
  const text = sentence.replace(/^#+\s*/, '')
  const plain = text.replace(MARKS, '')
  const known = [...facts.values()]
  const said = plain.replace(REFERENCE, '[[]]').normalize('NFKC').replace(/[‐‑‒]/g, '-').replace(/\s+/g, ' ')
  // Beside a figure, the length of time it covers is told in the reader's words too.
  const given = [...text.matchAll(REFERENCE)].flatMap(([, id]) => lengthsIn(facts.get(id)?.label ?? ''))
  const read = withoutKnown(said, known, names, given.length ? new Set([...stated, ...given]) : stated)
  if (ODD_NUMBER.test(plain)) return 'numbers'
  if (MARKUP.test(plain) || ADDRESS.test(read)) return 'links'
  if (/\p{N}/u.test(read) || CHANGED_FACT.test(read) || LIKE_A_NUMBER.test(read) || SPELLED.test(read)) return 'numbers'

  const parts: Part[] = []
  let bold = false
  for (const [index, chunk] of text.split(REFERENCE).entries()) {
    if (index % 2) {
      const fact = facts.get(chunk)
      if (!fact) return 'numbers'
      parts.push({ fact })
      continue
    }
    if (/\[\[|\]\]/.test(chunk)) return 'numbers'
    for (const [run, words] of chunk.split('**').entries()) {
      if (run) bold = !bold
      const written = words.replace(MARKS, '')
      if (written) parts.push({ text: written, bold })
    }
  }
  return parts.some((part) => 'fact' in part || /\p{L}/u.test(part.text)) ? parts : []
}

const CLOSERS = String.raw`["'”’»)*_\]]*`
const STOP = new RegExp(String.raw`\n|[。！？][”’」』）)]*|[.!?…؟।۔]${CLOSERS}(?=\s)`, 'gu')
const SHORT_FORM_LAST = rule(`${SHORT_FORM}$`)
/** An answer that opens with one word, such as `Yes.`, may go on for the usual number of sentences. */
const OPENER = /^[\p{P}\p{M}]*\p{L}[\p{L}\p{M}]{0,9}\p{P}*$/u
const ORDINAL_LAST = /(?<![\p{L}\p{N}.,])\d{1,2}\.$/u

export class AnswerReader {
  #buffer = ''
  #lineStart = true
  #block: 'paragraph' | 'item' = 'paragraph'
  #sentences = 0
  #most = MAX_SENTENCES
  #items = 0
  #starts = false
  #full = false

  /** `stated` holds counts such as `20 days`, the only numbers that may be written out. */
  constructor(private readonly facts: ReadonlyMap<string, Fact>, private readonly names: () => string[], private readonly stated: ReadonlySet<string> = new Set()) {}

  push(chunk: string): Piece[] {
    this.#buffer += chunk.replace(DROPPED, '')
    return this.#take(false)
  }

  /** The last sentence, once no more text comes. */
  end(): Piece[] {
    return this.#take(true)
  }

  #take(last: boolean): Piece[] {
    const pieces: Piece[] = []
    while (this.#buffer && !this.#full) {
      if (this.#lineStart) {
        const mark = LIST_MARK.exec(this.#buffer)
        // A line that may still turn out to open with a list mark waits for its next characters.
        if (!last && /^\s*(?:[-*•–]|\d{1,2}[.)]?)?\s*$/.test(this.#buffer) && !this.#buffer.includes('\n')) break
        this.#block = mark ? 'item' : 'paragraph'
        if (mark) this.#buffer = this.#buffer.slice(mark[0].length)
        this.#starts = true
        this.#lineStart = false
      }
      const stop = this.#stop(last)
      if (stop < 0) break
      const sentence = this.#buffer.slice(0, stop)
      this.#buffer = this.#buffer.slice(stop)
      this.#lineStart = sentence.endsWith('\n')
      pieces.push(...this.#read(sentence.trim().replace(/\s*\n\s*/g, ' ')))
    }
    return pieces
  }

  /** Where the first sentence ends, or -1 while what follows it may still be part of it. */
  #stop(last: boolean): number {
    for (const { 0: mark, index } of this.#buffer.matchAll(STOP)) {
      const end = index + mark.length
      const rest = this.#buffer.slice(end)
      const blank = /^[^\S\n]*\n/.test(rest)
      // What goes on in lower case or with a number is the same sentence; a stop before a line end leaves it to the line.
      if (mark === '\n' && (blank || LIST_MARK.test(rest))) return end
      if (blank) continue
      const next = /^[\s*_"'“‘«(]*(\S?)/u.exec(rest)![1]
      if (!next) break
      if (/[\p{Ll}\p{N}]/u.test(next)) continue
      const said = this.#buffer.slice(0, index + 1)
      if (mark.startsWith('.') && (SHORT_FORM_LAST.test(said) || ORDINAL_LAST.test(said))) continue
      return end
    }
    return last ? this.#buffer.length : -1
  }

  #read(sentence: string): Piece[] {
    if (!sentence) return []
    const parts = readSentence(sentence, this.facts, this.names(), this.stated)
    if (typeof parts === 'string') return [parts]
    if (!parts.length) return []
    if (this.#block === 'paragraph' && !this.#sentences && OPENER.test(sentence)) this.#most = MAX_SENTENCES + 1
    this.#full = this.#block === 'item' ? ++this.#items > MAX_ITEMS : ++this.#sentences > this.#most
    if (this.#full) return ['length']
    const piece: Piece = { block: this.#block, starts: this.#starts, parts }
    this.#starts = false
    return [piece]
  }
}
