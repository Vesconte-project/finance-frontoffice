'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import SegmentedControl from '@/components/ui/SegmentedControl'
import { buttonClass } from '@/components/ui/Button'
import MissingValue from '@/components/ui/MissingValue'
import StatePrompt from '@/components/ui/StatePrompt'
import { describeError } from '@/lib/model-lab/client'
import { labHref } from '@/lib/model-lab/ia'
import { question } from '@/lib/model-lab/question/client'
import { count, drawn, inHundred } from '@/lib/model-lab/question/numbers'
import { pollTab } from '@/lib/model-lab/run-poll'
import { ORDERS } from '@/lib/model-lab/question/read'
import type { Answer } from '@/lib/model-lab/question/types'
import { COUNTING, ORDER_WORDS, RUN_STATE_WORDS, STOP_TITLES, STOP_WORDS, countedHead, furthestByLuckText, furthestLuck, furthestText, gainText, missWord, triesNote, underOneText } from '@/lib/model-lab/question/words'
import styles from './tries.module.css'

/** One run with several versions: the list, each with its luck alone and with all counted. */
export type SeveralTriesProps = Readonly<{ answer: Answer }>
type List = NonNullable<Answer['list']>
type Order = List['order']

/** Picture 18: the furthest from zero with the luck of all, then every try. Pressing one opens its own page, which keeps the count of all. */
export default function SeveralTries({ answer }: SeveralTriesProps) {
  const [list, setList] = useState<List | null>(answer.list)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const [running, setRunning] = useState(answer.state === 'running')
  const router = useRouter()
  /** The last read that was asked for: an older one that comes after it is left. */
  const latest = useRef(0)
  const { test_id: testId } = answer
  const order = list?.order
  // While tries still run the list is read again, and at the end the page with what counts all of them.
  useEffect(() => {
    if (!running) return
    return pollTab({
      read: () => question.answer(testId, { order }),
      onRead: (next) => {
        if (next.list) setList(next.list)
        if (next.state === 'running') return
        setRunning(false)
        router.refresh()
      },
      onFail: () => {},
    })
  }, [running, testId, order, router])
  if (!list) return null
  const unit = (list.rows.find((r) => r.shown)?.shown ?? { unit: 'link' as const }).unit
  // What the luck of each counts: the tries of this run, and earlier ones about the same things.
  const counts = answer.try.luck_counts || list.asked
  const signed = unit === 'link' || unit === 'percent'
  const top = list.furthest ? list.rows.find((r) => r.version === list.furthest!.version) ?? null : null

  async function read(order: Order, cursor: string | null) {
    const turn = ++latest.current
    setBusy(true)
    setProblem(null)
    try {
      const next = (await question.answer(testId, { order, cursor })).list
      if (next && turn === latest.current) setList((before) => (cursor && before ? { ...next, rows: [...before.rows, ...next.rows] } : next))
    } catch (error) {
      if (turn === latest.current) setProblem(describeError(error))
    } finally {
      if (turn === latest.current) setBusy(false)
    }
  }

  return (
    <div className="min-w-0 space-y-5" data-several-tries="">
      {top?.shown ? (
        <section aria-label="The furthest from zero" className="flex flex-wrap items-center gap-x-8 gap-y-3 rounded-md border border-[var(--line)] bg-[var(--surface)] px-5 py-6 sm:px-6">
          <p className={styles.big}>{gainText(top.shown.value, top.shown.unit)}</p>
          <p className="min-w-0 max-w-[60ch] flex-1 basis-64 text-lg text-content-secondary">
            {furthestText(list.furthest!.says, top.shown.unit)} {top.luck && top.luck.counted_in_100 !== null ? furthestLuck(counts, top.luck.counted_in_100, top.shown.unit) : 'The luck of all of them is being counted.'}
          </p>
        </section>
      ) : null}
      {running ? <p role="status" className="text-body-sm text-content-secondary">{count(list.ran)} of {count(list.asked)} tries are done. The luck of all of them is counted at the end.</p> : null}
      <section aria-label="Every try" className="min-w-0 space-y-4 rounded-md border border-[var(--line)] bg-[var(--surface)] px-5 py-5 sm:px-6">
        {list.asked > 10 ? (
          <SegmentedControl<Order> ariaLabel="Order" value={list.order} onChange={(order) => void read(order, null)} options={ORDERS} optionDetails={{ as_asked: { label: ORDER_WORDS.as_asked }, luck: { label: ORDER_WORDS.luck }, value: { label: ORDER_WORDS.value } }} />
        ) : null}
        <div className={styles.scroll} data-scroll-x="" data-lenis-prevent-horizontal="" role="region" aria-label="Every try of this run" tabIndex={0}>
          <table className={styles.table} aria-busy={busy || undefined}>
            <caption className="sr-only">Every try of this run</caption>
            <thead>
              <tr>
                {list.columns.map((c) => <th key={c} scope="col">{c}</th>)}
                <th scope="col" className={styles.n}>{missWord(unit)}</th>
                <th scope="col" className={styles.n}>Luck, by itself</th>
                <th scope="col" className={styles.n}>{countedHead(counts)}</th>
              </tr>
            </thead>
            <tbody>
              {list.rows.map((row) => (
                <tr key={row.version} className={row.state === 'finished' ? styles.row : undefined}>
                  {list.columns.map((c, i) => <td key={c}>{i === 0 && row.state === 'finished' ? <Link prefetch={false} href={labHref.answer(answer.test_id, row.version)}>{row.values[i]}</Link> : row.values[i]}</td>)}
                  <td className={styles.n}>{row.shown ? (signed ? gainText(row.shown.value, row.shown.unit) : drawn(row.shown.value, row.shown.unit)) : <MissingValue variant="label" reason={row.stop ? STOP_TITLES[row.stop.kind] : RUN_STATE_WORDS[row.state]} detail={row.stop ? STOP_WORDS[row.stop.code](row.stop) : null} subject={missWord(unit)} />}</td>
                  <td className={styles.n}>{row.luck ? inHundred(row.luck.alone_in_100) : null}</td>
                  <td className={styles.n}>{row.luck ? row.luck.counted_in_100 === null ? <MissingValue variant="label" reason={COUNTING} subject="Luck" /> : inHundred(row.luck.counted_in_100) : null}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {list.next_cursor ? <button type="button" onClick={() => void read(list.order, list.next_cursor)} aria-disabled={busy || undefined} className={buttonClass({ variant: 'secondary', size: 'sm' })}>Show more</button> : null}
        {problem ? <StatePrompt compact id="lab.question.tries-failed" params={{ name: problem }} actions={(copy) => <button type="button" onClick={() => void read(list.order, null)} className={buttonClass({ variant: 'secondary', size: 'sm' })}>{copy.primary}</button>} /> : null}
        <div className="max-w-[85ch] space-y-1.5 text-body-sm text-content-secondary">
          <p>{triesNote(unit, 1)} Open a line to see its own page. It keeps the count of {count(counts)}.</p>
          {underOneText(list) ? <p>{underOneText(list)} {furthestByLuckText(list)}</p> : null}
          {list.stopped.map((s) => <p key={s.code}>{count(s.count)} did not run. {STOP_WORDS[s.code]({ facts: {} } as never)}</p>)}
        </div>
      </section>
    </div>
  )
}
