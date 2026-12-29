import { count, drawn, inHundred, rowDay, timesInHundred, written } from './numbers'
import type { AnswerType, FinalTestRead, RowIs } from './types'
import { againstWords, capital, gainText, rowsText, simpleWord } from './words'

/** The words of the final test: three results side by side, each with its luck. */
export type FinalBlock = Readonly<{ title: string; number: string; unit: string | null; says: string }>
type Judged = NonNullable<FinalTestRead['only_apart']>

const luckText = (in100: number, looks: number | null): string => `Luck alone does as well ${inHundred(in100)} ${timesInHundred(in100)}${looks === null ? '' : `, ${count(looks)} ${looks === 1 ? 'look' : 'looks'} counted`}.`

function block(title: string, judged: Judged, type: AnswerType, rowIs: RowIs, looks: number | null): FinalBlock {
  const cases = looks === null ? `${rowsText(judged.rows, rowIs)}.` : `${rowsText(judged.rows, rowIs)}, worth about ${count(judged.separate)} separate ${judged.separate === 1 ? 'case' : 'cases'}.`
  if (judged.miss !== undefined && judged.against !== undefined && judged.hardest) {
    const luck = judged.statement?.luck ? ` ${luckText(judged.statement.luck.counted_in_100, looks)}` : ''
    return { title, number: written(judged.miss, judged.unit), unit: 'off, on average', says: `${capital(againstWords(judged.hardest, type)).replace(/^“(.)/, (_, c: string) => `“${c.toUpperCase()}`)}: ${drawn(judged.against, judged.unit)}.${luck} ${cases}` }
  }
  const same = judged.same_side ? `${count(judged.same_side.times)} of ${rowsText(judged.same_side.of, rowIs)} went the same way. ` : ''
  return { title, number: gainText(judged.value ?? 0, judged.unit), unit: judged.unit === 'link' ? 'is the link' : null, says: `${same}${judged.luck_in_100 === undefined ? '' : `${luckText(judged.luck_in_100, looks)} `}${cases}` }
}

/** Closer or further off than the simple answer, by how much. */
const against = (value: number, unit: Judged['unit']): string => `${drawn(Math.abs(value), unit)} ${value < 0 ? 'further off' : 'closer'}`

export function finalBlocks(test: FinalTestRead, type: AnswerType, rowIs: RowIs): readonly FinalBlock[] {
  if (!test.only_apart || !test.all || !test.change) return []
  const { change } = test
  const rows = rowIs === 'month' ? 'months' : rowsText(2, rowIs).replace(/^2 /, '')
  const link = change.unit === 'link'
  const luck = change.luck_in_100 === null ? '' : ` Luck alone gives ${change.difference < 0 ? 'a fall' : 'a rise'} like this ${inHundred(change.luck_in_100)} ${timesInHundred(change.luck_in_100)}.`
  return [
    block(`Only the ${rows} kept apart`, test.only_apart, type, rowIs, test.looks ?? 0),
    block(`All the ${rows} together`, test.all, type, rowIs, null),
    link
      ? { title: 'Change from before', number: gainText(change.difference, change.unit), unit: null, says: `The link was ${gainText(change.before, change.unit)} before and is ${gainText(change.on_these, change.unit)} on these ${rows}.${luck}` }
      : { title: 'Change from before', number: written(Math.abs(change.difference), change.unit), unit: change.difference < 0 ? 'further off' : 'closer', says: `Against ${simpleWord(change.against, type) === 'no change' ? '“no change”' : simpleWord(change.against, type)}: ${against(change.before, change.unit)} before, ${against(change.on_these, change.unit)} on these ${rows}.${luck}` },
  ]
}

/** What the closed part says of the final test in one line. */
export function finalLine(test: FinalTestRead, type: AnswerType): string | null {
  if (test.state !== 'finished' || !test.only_apart) return null
  const { miss, against: rival, hardest, unit, value } = test.only_apart
  if (miss !== undefined && rival !== undefined && hardest) return `${written(miss, unit)} off, ${againstWords(hardest, type)} ${drawn(rival, unit)}`
  return value === undefined ? null : `The link: ${gainText(value, unit)}`
}

export const lookWords = (looks: number): string => (looks === 1 ? '1 time' : `${count(looks)} times`)
export const keptFrom = (test: FinalTestRead): string | null => (test.from ? rowDay(test.from, 'day') : null)
