import { count, drawn, inHundred, rowDay, timesInHundred, written } from './numbers'
import type { AnswerType, FinalTestRead, RowIs } from './types'
import { againstWords, capital, hardestRow, gainText, rowsText, simpleWord } from './words'

/** The words of the final test: three results side by side, each with its luck. */
export type FinalBlock = Readonly<{ title: string; number: string; unit: string | null; says: string }>
type Judged = NonNullable<FinalTestRead['only_apart']>

const luckText = (in100: number, looks: number | null): string => `Luck alone does as well ${inHundred(in100)} ${timesInHundred(in100)}${looks === null ? '' : `, ${count(looks)} ${looks === 1 ? 'look' : 'looks'} counted`}.`

/** The luck is counted after the test ends: until then the result stands without it. */
export const LUCK_COMING = 'Its luck is not counted yet.'
/** The result is there and its luck is not yet. */
export const luckComing = (test: FinalTestRead): boolean => test.state === 'finished' && test.only_apart !== null && test.only_apart !== undefined && (test.counting ?? test.only_apart.separate === null)

function block(title: string, judged: Judged, type: AnswerType, rowIs: RowIs, looks: number | null): FinalBlock {
  const cases = looks === null || judged.separate === null ? `${rowsText(judged.rows, rowIs)}.` : `${rowsText(judged.rows, rowIs)}, worth about ${count(judged.separate)} separate ${judged.separate === 1 ? 'case' : 'cases'}.`
  if (judged.miss !== undefined) {
    const rival = judged.against !== undefined && judged.against !== null && judged.hardest ? `${capital(againstWords(judged.hardest, type, hardestRow(judged)?.called)).replace(/^“(.)/, (_, c: string) => `“${c.toUpperCase()}`)}: ${drawn(judged.against, judged.unit)}.` : ''
    const luck = judged.statement?.luck ? ` ${luckText(judged.statement.luck.counted_in_100, looks)}` : judged.separate === null ? ` ${LUCK_COMING}` : ''
    return { title, number: written(judged.miss, judged.unit), unit: 'off, on average', says: `${rival}${luck} ${cases}`.trim() }
  }
  // For what happens after, `against` is the usual.
  const usual = type === 'after' && judged.against !== undefined && judged.against !== null ? `${capital(simpleWord('usual', type))}: ${gainText(judged.against, judged.unit)}. ` : ''
  const same = judged.same_side ? `${count(judged.same_side.times)} of ${rowsText(judged.same_side.of, rowIs)} went the same way. ` : ''
  return { title, number: gainText(judged.value ?? 0, judged.unit), unit: judged.unit === 'link' ? 'is the link' : null, says: `${usual}${same}${judged.luck_in_100 === undefined ? '' : judged.luck_in_100 === null ? (judged.separate === null ? `${LUCK_COMING} ` : '') : `${luckText(judged.luck_in_100, looks)} `}${cases}` }
}

/** Closer or further off than the simple answer, by how much. */
const against = (value: number, unit: Judged['unit']): string => `${drawn(Math.abs(value), unit)} ${value < 0 ? 'further off' : 'closer'}`

export function finalBlocks(test: FinalTestRead, type: AnswerType, rowIs: RowIs): readonly FinalBlock[] {
  const rows = rowIs === 'month' ? 'months' : rowsText(2, rowIs).replace(/^2 /, '')
  const blocks = [
    ...(test.only_apart ? [block(`Only the ${rows} kept apart`, test.only_apart, type, rowIs, test.looks ?? 0)] : []),
    ...(test.all ? [block(`All the ${rows} together`, test.all, type, rowIs, null)] : []),
  ]
  // The change is made without the facts of the measure: its unit is the one of the results beside it.
  const change = test.change && test.only_apart ? { ...test.change, unit: test.change.unit ?? test.only_apart.unit } : null
  if (!change) return blocks
  const link = change.unit === 'link'
  const called = hardestRow({ hardest: change.against, hardest_line: change.against_line, list: test.only_apart?.list })?.called
  const luck = change.luck_in_100 === null ? '' : ` Luck alone gives ${change.difference < 0 ? 'a fall' : 'a rise'} like this ${inHundred(change.luck_in_100)} ${timesInHundred(change.luck_in_100)}.`
  return [
    ...blocks,
    link
      ? { title: 'Change from before', number: gainText(change.difference, change.unit), unit: null, says: `The link was ${gainText(change.before, change.unit)} before and is ${gainText(change.on_these, change.unit)} on these ${rows}.${luck}` }
      : { title: 'Change from before', number: written(Math.abs(change.difference), change.unit), unit: change.difference < 0 ? 'further off' : 'closer', says: `Against ${change.against === 'no_change' ? '“no change”' : simpleWord(change.against, type, called)}: ${against(change.before, change.unit)} before, ${against(change.on_these, change.unit)} on these ${rows}.${luck}` },
  ]
}

/** What the closed part says of the final test in one line. */
export function finalLine(test: FinalTestRead, type: AnswerType): string | null {
  if (test.state !== 'finished' || !test.only_apart) return null
  const { miss, against: rival, hardest, unit, value } = test.only_apart
  if (miss !== undefined && (rival === undefined || rival === null || !hardest)) return `${written(miss, unit)} off, on average`
  if (miss !== undefined && rival !== undefined && rival !== null && hardest) return `${written(miss, unit)} off, ${againstWords(hardest, type, hardestRow(test.only_apart)?.called)} ${drawn(rival, unit)}`
  if (value !== undefined && type === 'after') return `${gainText(value, unit)}${rival === undefined || rival === null ? '' : `, ${simpleWord('usual', type)} ${gainText(rival, unit)}`}`
  return value === undefined ? null : `The link: ${gainText(value, unit)}`
}

export const lookWords = (looks: number): string => (looks === 1 ? '1 time' : `${count(looks)} times`)
export const keptFrom = (test: FinalTestRead): string | null => (test.from ? rowDay(test.from, 'day') : null)
