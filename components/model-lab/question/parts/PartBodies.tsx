import type { ReactNode } from 'react'
import Link from 'next/link'
import MissingValue from '@/components/ui/MissingValue'
import { MISSING_REASON } from '@/lib/missing-value'
import { labHref } from '@/lib/model-lab/ia'
import { count, drawn, inHundred, sentenceText } from '@/lib/model-lab/question/numbers'
import { capital, COUNTING, gainText, hardestRow, ownMiss, PART_TEXT, rangeText, rowsText, simpleWord, spanText, stretchesText, timesUnder, unavailableWord } from '@/lib/model-lab/question/words'
import type { Answer, Unit } from '@/lib/model-lab/question/types'
import EstimatedDays from '../drawings/EstimatedDays'
import styles from './parts.module.css'

const None = ({ answer, field }: { answer: Answer; field: string }) => <MissingValue reason={unavailableWord(answer, field)} variant="label" />
const Lost = () => <MissingValue reason={MISSING_REASON.notCalculated} variant="label" />

type Row = Readonly<{ id: string; name: string; cells: readonly ReactNode[] }>
function Table({ label, head, rows }: { label: string; head: readonly string[]; rows: readonly Row[] }) {
  return (
    <div className={styles.scroll} role="region" aria-label={label} tabIndex={0} data-scroll-x="" data-lenis-prevent-horizontal="">
      <table className={styles.table}>
        <thead><tr>{head.map((name, i) => <th key={name} scope="col" className={i ? styles.figure : undefined}>{name}</th>)}</tr></thead>
        <tbody>{rows.map(({ id, name, cells }) => <tr key={id}><th scope="row">{name}</th>{cells.map((cell, i) => <td key={i} className={styles.figure}>{cell}</td>)}</tr>)}</tbody>
      </table>
    </div>
  )
}

/** Part 1: every simple answer, the hardest first, with its luck and its range. */
export function ComparedWith({ answer }: { answer: Answer }) {
  const { against, type, period } = answer
  if (!against) return <None answer={answer} field="against" />
  const { unit, list } = against
  const far = list.some((x) => x.miss !== null)
  const value = list.some((x) => x.value != null)
  return (
    <div className={styles.stack}>
      {far && against.own !== null ? <p>{ownMiss(against.own, unit, type, period ? rowsText(against.rows, period.row_is) : count(against.rows))}</p> : null}
      <Table label="Compared with" head={[PART_TEXT.simple, ...(far ? [PART_TEXT.miss] : []), ...(value ? [PART_TEXT.value] : []), far ? PART_TEXT.closer : PART_TEXT.difference, PART_TEXT.luckIn100, PART_TEXT.range]}
        rows={list.map((x) => ({
          id: x.line ?? x.name, name: capital(simpleWord(x.name, type, x.called)),
          cells: [
            ...(far ? [x.miss === null ? <Lost key="miss" /> : drawn(x.miss, unit, { places: unit === 'points' ? 3 : undefined })] : []),
            ...(value ? [x.value == null ? <Lost key="value" /> : gainText(x.value, unit)] : []),
            x.gain === null ? (type === 'link' && answer.shown && 'value' in answer.shown ? gainText(answer.shown.value, unit) : <Lost key="gain" />) : drawn(x.gain, unit, { signed: true, places: unit === 'points' ? 3 : undefined }),
            x.luck_in_100 === null ? <Lost key="luck" /> : inHundred(x.luck_in_100),
            x.low === null || x.high === null ? <Lost key="range" /> : rangeText(x.low, x.high, unit),
          ],
        }))} />
      {list.length > 1 ? <p>{PART_TEXT.hardestFirst}</p> : null}
    </div>
  )
}

/** Part 3: stretches of equal years, each with the same number as the answer. */
export function Periods({ answer }: { answer: Answer }) {
  const { parts, against, type, period, shown } = answer
  if (!parts) return <None answer={answer} field="parts" />
  const unit: Unit | null = shown ? shown.unit : 'link'
  const rowIs = period?.row_is ?? 'month'
  const compared = parts.list.some((p) => p.against !== null) && against
  const same = parts.list.some((p) => p.same_side !== undefined)
  const came = parts.list.some((p) => p.came !== undefined)
  const value = (n: number) => (compared ? drawn(n, unit) : gainText(n, unit))
  return (
    <div className={styles.stack}>
      {parts.closer_in !== null && against ? <p>{stretchesText(parts.closer_in, parts.of, against, type)}</p> : null}
      <Table label="Period by period" head={[PART_TEXT.period, PART_TEXT.cases, compared ? PART_TEXT.miss : type === 'link' ? PART_TEXT.link : PART_TEXT.value, ...(compared ? [capital(simpleWord(against.hardest, type, hardestRow(against)?.called))] : []), ...(same ? [PART_TEXT.sameWay] : []), ...(came ? [PART_TEXT.came] : [])]}
        rows={parts.list.map((p) => ({
          id: p.first, name: spanText(p.first, p.last, rowIs),
          cells: [count(p.rows), p.value === null ? <Lost key="value" /> : value(p.value), ...(compared ? [p.against === null ? <Lost key="against" /> : drawn(p.against, unit)] : []), ...(same ? [p.same_side === undefined ? <Lost key="same" /> : count(p.same_side)] : []), ...(came ? [p.came === undefined ? <Lost key="came" /> : count(p.came)] : [])],
        }))} />
    </div>
  )
}

/** Part 4: what the luck was counted from, and the tries that it counts. */
export function LuckCounted({ answer, triesTable }: { answer: Answer; triesTable: ReactNode }) {
  const { trust, period, tries } = answer
  const luck = trust?.statements[0]?.luck
  const facts: readonly (readonly [string, string])[] = luck ? [
    ...(period ? [[PART_TEXT.judged, rowsText(period.rows, period.row_is)] as const] : []),
    [PART_TEXT.separate, count(luck.cases)], [PART_TEXT.tries, count(luck.tries)], [PART_TEXT.luckAll, timesUnder(luck.counted_in_100)], [PART_TEXT.luckAlone, timesUnder(luck.alone_in_100)],
  ] : []
  return (
    <div className={styles.stack}>
      {luck ? (
        <>
          <dl className={styles.pairs}>{facts.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
          <p>{PART_TEXT.luckSays} {luck.directions === 2 ? PART_TEXT.bothWays : PART_TEXT.oneWay}</p>
        </>
      ) : trust?.state === 'counting' ? <MissingValue reason={COUNTING} variant="label" /> : <None answer={answer} field="trust" />}
      {tries ? <><h4>{PART_TEXT.yourTries}</h4>{triesTable}<p><Link className={styles.quiet} href={labHref.question(answer.question_id)}>{PART_TEXT.allTries}</Link></p></> : <p><MissingValue subject={PART_TEXT.yourTries} reason={unavailableWord(answer, 'tries')} variant="label" /></p>}
    </div>
  )
}

/** Part 6: what was assumed, with each day that we estimated. */
export function Assumed({ answer }: { answer: Answer }) {
  const { assumed, estimated, extras, period } = answer
  const says = extras.filter((x) => x.extra !== 'without_rows_already_so' && x.says.length)
  if (!assumed.length && !estimated) return <None answer={answer} field="estimated" />
  return (
    <div className={styles.stack}>
      {assumed.length ? <ul className={styles.lines}>{assumed.map((x) => <li key={x.code}>{capital(x.says)}</li>)}</ul> : null}
      {says.length ? <p>{says.map((x) => sentenceText(x.says)).join(' ')}</p> : null}
      {estimated?.measures.length ? <EstimatedDays estimated={estimated} rowIs={period?.row_is ?? null} /> : null}
    </div>
  )
}

export function NotLookedAt({ answer }: { answer: Answer }) {
  return answer.not_looked_at.length ? <ul className={styles.lines}>{answer.not_looked_at.map((x) => <li key={x.code}>{capital(x.says)}</li>)}</ul>
    : answer.unavailable.question ? <None answer={answer} field="question" /> : <p>{PART_TEXT.nothing}</p>
}

