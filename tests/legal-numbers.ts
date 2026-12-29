import { legalStrings, type LegalBody, type LegalLanguage } from '../lib/legal'

/*
 * Reads the numbers out of a legal text, written the same way for both languages, so that the
 * Portuguese and the English of one section can be compared: "15 dias úteis" and "15 working days"
 * both read "15 working days", "5000 €" and "€5,000" both read "5000 euros".
 *
 * "One" is a number only where it counts: "one month", "um mês", "at least one of", "once a year".
 * Elsewhere "um" and "one" are an article and a pronoun. "A month" is not a number: write "one month".
 */

const WORDS: Record<LegalLanguage, Record<string, number>> = {
  en: {
    zero: 0, one: 1, two: 2, both: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
    eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19,
    twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90, hundred: 100,
  },
  pt: {
    zero: 0, um: 1, uma: 1, dois: 2, duas: 2, ambos: 2, ambas: 2, três: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10,
    onze: 11, doze: 12, treze: 13, catorze: 14, quatorze: 14, quinze: 15, dezasseis: 16, dezassete: 17, dezoito: 18, dezanove: 19,
    vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90, cem: 100,
  },
}

const MONTHS: Record<LegalLanguage, readonly string[]> = {
  en: ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'],
  pt: ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'],
}

/** A unit as each language writes it. The longer names come first: "dias úteis" before "dias". */
const UNITS: Record<LegalLanguage, readonly (readonly [pattern: string, unit: string])[]> = {
  en: [
    ['(?:working|business) days?', 'working days'], ['(?:calendar )?days?', 'days'], ['weeks?', 'weeks'], ['months?', 'months'], ['quarters?', 'quarters'],
    ['years?', 'years'], ['hours?', 'hours'], ['minutes?', 'minutes'], ['seconds?', 'seconds'],
  ],
  pt: [
    ['dias? út(?:il|eis)', 'working days'], ['dias?', 'days'], ['semanas?', 'weeks'], ['m[êe]s(?:es)?', 'months'], ['trimestres?', 'quarters'],
    ['anos?', 'years'], ['horas?', 'hours'], ['minutos?', 'minutes'], ['segundos?', 'seconds'],
  ],
}

/** What may stand between a number and its unit: "two more months", "os 14 primeiros dias". */
const BETWEEN: Record<LegalLanguage, string> = { en: '(?:more|further|extra|full|whole|first|last)', pt: '(?:primeir[oa]s|últim[oa]s|outr[oa]s)' }

const TENS = { en: 'twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety', pt: 'vinte|trinta|quarenta|cinquenta|sessenta|setenta|oitenta|noventa' }

type Rule = readonly [pattern: string, read: (...groups: string[]) => string]

/** `\b` does not see "ê" or "ú" as letters, so a word ends where no letter or digit follows. */
const START = '(?<![\\p{L}\\p{N}])'
const END = '(?![\\p{L}\\p{N}])'

/** The rules of one language, the more exact ones first. What one reads, the next ones no longer see. */
function rulesOf(language: LegalLanguage): readonly Rule[] {
  const en = language === 'en'
  const words = WORDS[language]
  const digits = en ? '\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?|\\d+(?:\\.\\d+)?' : '\\d{1,3}(?:[ .]\\d{3})+(?:,\\d+)?|\\d+(?:,\\d+)?'
  const compound = `(?:${TENS[language]})${en ? '[- ]' : ' e '}(?:${Object.keys(words).filter((word) => words[word] > 0 && words[word] < 10).join('|')})`
  const word = `${compound}|${Object.keys(words).join('|')}`
  const above1 = `${compound}|${Object.keys(words).filter((name) => words[name] !== 1).join('|')}`
  const value = (text: string) => {
    if (/\d/.test(text)) return String(Number(en ? text.replaceAll(',', '') : text.replace(/[ .]/g, '').replace(',', '.')))
    return String(text.toLowerCase().split(en ? /[- ]/ : ' e ').reduce((sum, part) => sum + words[part], 0))
  }
  const unit = UNITS[language].map(([pattern]) => pattern).join('|')
  const quantity = (number: string, name: string) => `${number} ${number === '1' ? name.replace(/s$/, '') : name}`
  const unitOf = (text: string) => UNITS[language].find(([pattern]) => new RegExp(`^(?:${pattern})$`, 'iu').test(text))?.[1] ?? text
  const month = MONTHS[language].join('|')
  const date = (year: string, name: string, day?: string) =>
    [year, String(MONTHS[language].indexOf(name.toLowerCase()) + 1).padStart(2, '0'), ...(day ? [day.padStart(2, '0')] : [])].join('-')
  const times = (count: string, per?: string) => quantity(count, 'times') + (per ? ` a ${unitOf(per).replace(/s$/, '')}` : '')
  const every = en ? `(?: (?:an?|per|each|every) (${unit}))` : `(?: (?:por|a cada|em cada) (${unit}))`

  return [
    ['(doi:[^\\s,;]+)', (identifier) => identifier],
    ['(\\d{4}-\\d{2}-\\d{2})', (day) => day],
    ...(en ? [
      [`(\\d{1,2}) (${month}) (\\d{4})`, (day, name, year) => date(year, name, day)],
      [`(${month}) (\\d{1,2}), (\\d{4})`, (name, day, year) => date(year, name, day)],
      [`(${month}) (\\d{4})`, (name, year) => date(year, name)],
      ['articles? (\\d+(?:-[A-Z])?)((?:\\(\\w+\\))*)', (article, parts) => `article ${article}${parts}`],
    ] satisfies Rule[] : [
      [`(\\d{1,2})\\.?º? de (${month}) de (\\d{4})`, (day, name, year) => date(year, name, day)],
      [`(${month}) de (\\d{4})`, (name, year) => date(year, name)],
      ['artigos? (\\d+)\\.?º?(-[A-Z])?(?:, n\\.º (\\d+))?(?:, al[íi]nea ([a-z]+)\\))?', (article, letter = '', number, point) => `article ${article}${letter}${number ? `(${number})` : ''}${point ? `(${point})` : ''}`],
    ] satisfies Rule[]),
    // A law by its number, "84/2021" or "2019/790", with or without the letters of the Union after it.
    ['(\\d+(?:-[A-Z])?/\\d{2,4})(?:/[A-Z]{2,3})?', (law) => law],
    // A postcode.
    ['(\\d{4}-\\d{3})', (code) => code],
    [`(?:€|EUR) ?(${digits})|(${digits}) ?(?:€|EUR|euros?)`, (before, after) => `${value(before ?? after)} euros`],
    [`(${digits}|${word}) ?(?:%|${en ? 'per ?cent' : 'por cento'})`, (number) => `${value(number)}%`],
    en ? [`once${every}`, (per) => times('1', per)] : [`uma vez${every}`, (per) => times('1', per)],
    ...(en ? [[`twice${every}?`, (per) => times('2', per)]] satisfies Rule[] : []),
    [`(${digits}|${above1}) (?:${en ? 'times' : 'vezes'})${every}?`, (number, per) => times(value(number), per)],
    // An age has no unit in English: "18 or over", "aged 18", "under 18".
    ...(en ? [[`(?:aged (\\d+)|(\\d+) (?:or|and) (?:over|older)|under (\\d+)(?! ?(?:${unit})))`, (...ages) => `${ages.find(Boolean)} years`]] satisfies Rule[] : []),
    [`(${digits}|${word})[- ](?:${BETWEEN[language]} )?(${unit})`, (number, name) => quantity(value(number), unitOf(name))],
    en ? ['at least one', () => 'at least 1'] : ['pelo menos uma?(?! vez)', () => 'at least 1'],
    [en ? 'half' : 'metade', () => 'half'],
    [`(${digits}|${above1})`, value],
  ]
}

const compile = (language: LegalLanguage) => rulesOf(language).map(([pattern, read]) => [new RegExp(`${START}(?:${pattern})${END}`, 'giu'), read] as const)
const RULES = { en: compile('en'), pt: compile('pt') }

/** The numbers of a text, in the order it says them. Addresses of links and names in code are left out. Every kind of space reads as one. */
export function numbersIn(text: string, language: LegalLanguage): string[] {
  let rest = text.replace(/\s+/g, ' ').replace(/\]\([^)]*\)/g, ']').replace(/`[^`]*`/g, ' ').replace(/\{[a-zA-Z]+\}/g, ' ')
  // A label of the site stays in English on a Portuguese page, with its translation beside it: one saying, not two.
  if (language === 'pt') {
    rest = rest.replace(/«([^»]*)» \(([^)]*)\)/g, (both, label: string, translation: string) =>
      numbersIn(label, 'en').join() === numbersIn(translation, 'pt').join() ? `(${translation})` : both)
  }
  const found: { at: number; number: string }[] = []
  for (const [pattern, read] of RULES[language]) {
    rest = rest.replace(pattern, (match: string, ...groups: unknown[]) => {
      const at = groups.findIndex((group) => typeof group === 'number')
      found.push({ at: groups[at] as number, number: read(...groups.slice(0, at) as string[]) })
      return '·'.repeat(match.length)
    })
  }
  return found.sort((a, b) => a.at - b.at).map(({ number }) => number)
}

/** The passages of each section: its title, paragraphs, list items and table cells. The "In short" lines are one more section. */
export function passagesBySection(body: LegalBody): { id: string; passages: string[] }[] {
  return [
    { id: 'in-short', passages: [...body.summary] },
    ...body.sections.map((section) => ({ id: section.id, passages: legalStrings({ summary: [], sections: [section] }) })),
  ]
}

/** The first list less what the second has, each repeat counted. */
export function without(list: readonly string[], other: readonly string[]): string[] {
  const left = [...other]
  return list.filter((entry) => {
    const at = left.indexOf(entry)
    if (at === -1) return true
    left.splice(at, 1)
    return false
  })
}
