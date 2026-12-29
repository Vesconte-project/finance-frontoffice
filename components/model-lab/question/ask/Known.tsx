'use client'

import type { ReactNode } from 'react'
import MissingValue from '@/components/ui/MissingValue'
import { buttonClass } from '@/components/ui/Button'
import { coinsAmount, count } from '@/lib/model-lab/question/numbers'
import type { Ask, Coins, Facts, Price } from '@/lib/model-lab/question/types'
import { apartWord, ASK, COUNT_WORDS, COUNTING, daysText, judgedWord, LAB, learnWord, overText, priceSum, priceText, restText, rowLength, timeText } from '@/lib/model-lab/question/words'
import styles from './Ask.module.css'

const coinsText = (coins: NonNullable<Coins>): string => `${ASK.coins} ${coinsAmount(coins.remaining)} ${coins.remaining === 1 ? coins.unit.one : coins.unit.many}`
export const CoinsLine = ({ coins }: { coins: Coins }) => (coins ? <span className={styles.coins}>{coinsText(coins)}</span> : null)

function Row({ name, value, under, phone = true }: { name: string; value: ReactNode; under?: ReactNode; /** The bar at the foot has it on a phone. */ phone?: boolean }) {
  return <div data-wide-only={phone ? undefined : ''}><dt>{name}</dt><dd>{value}{under ? <span className={styles.under}>{under}</span> : null}</dd></div>
}

/** What is known before it runs, from the count of the engine, with the price and Run. */
export default function Known({ ask, facts, price, coins, canRun, short, children }: Readonly<{ ask: Ask; facts: Facts; price: Price | null; coins: Coins; canRun: boolean; /** The one measure with estimated days is a line here, not a table. */ short: boolean; children?: ReactNode }>) {
  const { judged, to_learn: learn, separate, events, apart, state, why } = facts
  const learns = learn !== null || apart !== null || ask.kind === 'forecast'
  const missing = <MissingValue variant="label" reason={state === 'counting' ? COUNTING : ASK.notCounted} />
  const sum = price ? priceSum(price) : null
  const rowIs = judged?.row_is ?? 'month'
  const one = short ? facts.estimated.measures.find((measure) => measure.estimated > 0) : undefined
  return (
    <section className={styles.panel} aria-labelledby="ask-known" data-ask-known={state}>
      <h2 id="ask-known" className={styles.h2}>{LAB.known}</h2>
      <dl className={styles.known}>
        <Row name={judged ? judgedWord(judged.row_is, learns) : ASK.cases} value={judged ? count(judged.rows) : missing} under={judged ? <>{daysText(judged.first, judged.last, judged.row_is)}{rowLength(judged) ? <span className={styles.under}>{rowLength(judged)}</span> : null}{facts.estimated.rows_with ? <span className={styles.under}>{restText(facts.estimated.rows_with, judged.rows)}</span> : null}</> : null} />
        {events ? <Row name={ASK.events} value={count(events.count)} under={events.separate === events.count ? null : `${count(events.separate)} ${ASK.separateEvents}`} /> : null}
        {apart ? (
          <Row name={apartWord(rowIs)} value={apart.rows === null ? missing : count(apart.rows)} under={apart.can_be_judged === undefined ? null : <>{count(apart.can_be_judged)} can be judged today{apart.seen_before && apart.seen_before.rows > 0 ? <span className={styles.under}>You saw {count(apart.seen_before.rows)} of {count(apart.seen_before.of)} in other results</span> : null}</>} />
        ) : null}
        {learn ? <Row name={learnWord(learn.row_is ?? rowIs)} value={count(learn.rows)} under={daysText(learn.first, learn.last, learn.row_is ?? rowIs)} /> : null}
        {separate ? <Row name={`${ASK.separate} ${separate.each}`} value={count(separate.count)} /> : null}
        {ask.tries.luck_counts > 1 ? <Row name={ASK.triesCounted} value={count(ask.tries.luck_counts)} /> : <Row name={ASK.yourTry} value={`${count(ask.tries.this)} ${ASK.onThis}`} />}
        {price && price.versions > 1 ? <Row name={ASK.triesInRun} value={count(price.versions)} /> : null}
        {one ? <Row name={ASK.estimated} value={`${count(one.estimated)} of ${count(one.values)}`} under={`${one.name}${one.wait.working_days === null ? '' : `, ${count(one.wait.working_days)} working days after${one.wait.after === 'period_end' ? ' the period' : ''}`}`} /> : null}
        {apart ? <Row name={ASK.finalLater} value={priceText(apart.price)} under={apart.price.provisional ? ASK.example : null} /> : null}
        {canRun && ask.time ? <Row name={ASK.time} value={timeText(ask.time.at_most_seconds)} /> : null}
        {canRun && price ? <Row name={price.provisional ? ASK.examplePrice : ASK.price} value={priceText(price)} under={sum || coins ? <>{sum}{coins ? <span className={sum ? styles.under : undefined}>{coinsText(coins)}</span> : null}</> : null} phone={false} /> : null}
      </dl>
      {why ? <p className={styles.why}>{COUNT_WORDS[why]}</p> : null}
      {canRun && ask.time?.over ? <p className={styles.why} data-may-not-end="">{overText(ask.time.over)}</p> : null}
      {children}
    </section>
  )
}

export function RunButton({ onRun, starting, busy }: Readonly<{ onRun: () => void; starting: boolean; busy: boolean }>) {
  return <button type="button" className={`${buttonClass()} ${styles.runButton}`} aria-disabled={starting || busy || undefined} aria-busy={starting || undefined} onClick={onRun}>{LAB.run}</button>
}
