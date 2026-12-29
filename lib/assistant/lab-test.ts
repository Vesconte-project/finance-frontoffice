import { amountText } from '../model-lab/composer-view'
import { COUNTED, type Counted } from './counted'
import { labLink, type ToolData, type ToolResult } from './tools-client'

/*
 * What the page makes of the Lab tools' answers: the card of a prepared test, the address it opens,
 * the same answer for the reader's AI without the address, and the limits the AI may write.
 */

/** What the reader sees of a prepared test, in the tool's own words. */
export type TestCard = {
  what: string
  stocks: string[]
  tests: number
  price: string | null
  trades: string
  time: string
  chosenToday: string
  /** What running it needs, for a reader who cannot run it now. */
  toRun: string | null
}
export type LabAnswer = {
  result: unknown
  counts: string[]
  test: { link: string; card: TestCard } | null
  /** What a test that was not prepared has to change, for the reader. */
  toChange: string | null
}

const COUNT = new RegExp(String.raw`(?<![\w.%$-])(\d{1,4}(?:(?:, (?:and |or )?| and | or | to )\d{1,4})*)[ -](?:trading )?(${COUNTED.map((kind) => kind.slice(0, -1)).join('|')})s?\b`, 'g')

/** Every count that the answer states, as `20 days`. A prepared test has none: its card says them. */
function countsOf(data: ToolData['prepare_lab_test'] | ToolData['lab_vocabulary']): string[] {
  const counts = new Set<string>()
  const add = (value: unknown, kind: Counted | undefined) => {
    if (kind && Number.isInteger(value) && (value as number) >= 0 && (value as number) <= 9999) counts.add(`${value} ${kind}`)
  }
  const read = (value: unknown): void => {
    if (typeof value === 'string') {
      for (const [, numbers, kind] of value.matchAll(COUNT)) for (const number of numbers.match(/\d+/g)!) add(Number(number), `${kind}s` as Counted)
    } else if (typeof value === 'object' && value !== null) Object.values(value).forEach(read)
  }
  if ('topic' in data) {
    read(data)
    for (const { unit, min, max, default: usual } of data.settings) {
      const kind = COUNTED.find((name) => name === unit)
      for (const value of [min, max, ...(Array.isArray(usual) ? usual : [usual])]) add(value, kind)
    }
  } else if (!data.test) {
    // The address is no text of the answer.
    read({ ...data, url: null })
    for (const { at, min, max, example } of data.problems) {
      const kind = COUNTED.find((name) => new RegExp(`(?:^|_)${name}(?:$|[_[])`).test(at))
      for (const value of [min, max, example]) add(value, kind)
    }
  }
  return [...counts]
}

/** The card is short. What does not sell a stock is a row of the composer's Review, read before anything runs. */
const tradesInShort = (text: string) => text.replace(/ It does not sell [^.]*\.$/, '')
const firstSentence = (text: string) => /^.*?\.(?= [A-Z]|$)/.exec(text)?.[0] ?? text

/** The first thing to change: where it is, and what the tool says of it. A name that the tool gives back is the AI's, so it is not repeated. */
function firstChange(problems: ToolData['prepare_lab_test']['problems']): string {
  const problem = problems.find(({ level }) => level === 'block')
  if (!problem || problem.reason === 'unknown_setting') return 'It asks for something the Lab does not have.'
  const at = problem.at.replace(/\[\d+\]$/, '').replace(/[._]/g, ' ')
  // After the first sentence, the tool tells the AI where to look for a stock.
  return `${at.charAt(0).toUpperCase()}${at.slice(1)}: ${problem.reason === 'unknown_symbol' ? firstSentence(problem.message) : problem.message}`
}

/** Null for the answer of any other tool. */
export function labAnswer(answer: unknown): LabAnswer | null {
  // The answer's own addresses are for the page.
  const result = { ...(answer as ToolResult), withheld: [] }
  if (result.tool === 'lab_vocabulary') return { result, counts: countsOf(result.data as ToolData['lab_vocabulary']), test: null, toChange: null }
  if (result.tool !== 'prepare_lab_test') return null
  const { url, ...data } = result.data as ToolData['prepare_lab_test']
  const link = url ? labLink(url) : null
  const counts = countsOf({ url, ...data })
  if (!link || !data.test) return { result: { ...result, data }, counts, test: null, toChange: firstChange(data.problems) }
  const { tests: what, trades, time, chosen_today: chosenToday, count: tests } = data.test
  return {
    result: { ...result, data },
    counts,
    toChange: null,
    test: {
      link: link.link,
      card: {
        what, stocks: link.stocks, tests, trades: tradesInShort(trades), time: firstSentence(time), chosenToday, toRun: data.to_run ?? null,
        price: data.price && `about ${amountText(data.price.coins, { one: 'coin', many: 'coins' })}`,
      },
    },
  }
}
