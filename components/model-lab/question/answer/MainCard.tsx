import type { ReactNode } from 'react'
import MissingValue from '@/components/ui/MissingValue'
import { count, inHundred, rowDay, written } from '@/lib/model-lab/question/numbers'
import { afterBig, COUNTING, eachBelow, DRAWING_WORDS, farOff, farOffRival, gainText, linkThen, medianText, RESULT, rowWord, simpleWord, unavailableWord } from '@/lib/model-lab/question/words'
import type { Answer } from '@/lib/model-lab/question/types'
import NowOfMany from './NowOfMany'
import Said from './Said'
import styles from './answer.module.css'

type Card = Readonly<{ big: ReactNode; lead: ReactNode; facts: readonly Fact[]; over?: string }>
type Fact = Readonly<{ id: string; value: ReactNode; label: ReactNode }>
const Of = ({ times, of, what }: { times: number; of: number; what: string }) => <>{count(times)} <small>of {count(of)} {what}</small></>

function linkFacts(answer: Answer): Card | null {
  const { shown, period, unavailable } = answer
  if (!shown || !('same_side' in shown)) return null
  const { value, unit, same_side: same, size, says } = shown
  const before = answer.changed ? answer.tries?.rows.find((row) => row.test_id === answer.changed!.from) : null
  const said = before?.shown ? linkThen(before.number, before.shown.value, before.shown.unit) : RESULT.link
  const link: Fact = { id: 'link', value: gainText(value, unit), label: said }
  const sized: Fact | null = size
    ? { id: 'size', value: gainText(size.moves, size.unit), label: <>{size.says}{size.low !== null && size.high !== null ? ` Range ${gainText(size.low, size.unit)} to ${gainText(size.high, size.unit)}.` : ''}{size.unit === null || size.when_unit === null ? ` ${DRAWING_WORDS.noCurrency}` : ''}</> }
    : unavailable['shown.size'] ? { id: 'size', value: <MissingValue reason={unavailableWord(answer, 'shown.size')} variant="label" />, label: 'How much one did for a move of the other.' } : null
  const rest = says.length ? <> <Said pieces={says} /></> : null
  if (!same) return { big: link.value, lead: <>{said}{rest}</>, facts: sized ? [sized] : [] }
  return {
    big: <Of times={same.times} of={same.of} what={rowWord(period?.row_is ?? 'month', same.of)} />,
    lead: <>{RESULT.wentSame}{same.if_no_link === null ? null : <> Two things with no link do that in <b className={styles.strong}>{count(same.if_no_link)}</b>.</>}{rest}</>,
    facts: sized ? [link, sized] : [link],
  }
}

function afterFacts(answer: Answer): Card | null {
  const { shown } = answer
  if (!shown || !('usual_median' in shown)) return null
  const { value, usual, unit, median, usual_median, above_usual: above, says } = shown
  return {
    big: gainText(value, unit), lead: <><Said pieces={says} />{unit === null ? ` ${DRAWING_WORDS.noCurrency}` : ''}</>,
    facts: [
      ...(usual === null ? [] : [{ id: 'usual', value: gainText(usual, unit), label: RESULT.usualAfter }]),
      ...(median === null ? [] : [{ id: 'median', value: gainText(median, unit), label: medianText(usual_median, unit) }]),
      ...(above === null ? [] : [{ id: 'above', value: <Of times={above.times} of={above.of} what="events" />, label: RESULT.aboveUsual }]),
    ],
  }
}

function forecastFacts(answer: Answer): Card | null {
  const { shown, now, period, against, type } = answer
  if (!shown || !('miss' in shown)) return null
  const rowIs = period?.row_is ?? 'month'
  let big: ReactNode = <MissingValue reason={unavailableWord(answer, 'now')} variant="label" />
  let lead: ReactNode = null
  if (now && 'things' in now) {
    big = <>{count(now.how_many)} <small>things</small></>
    lead = eachBelow(now.things.length, now.how_many)
  } else if (now && 'usual' in now) {
    if (now.unit === 'in_100') {
      const { unit, rest } = afterBig(now.says)
      big = now.value === null ? big : <>{inHundred(now.value)}{unit ? <small> {unit}</small> : null}</>
      lead = <><Said pieces={rest} />{now.usual === null || now.says.some((piece) => 'number' in piece && piece.number === now.usual) ? null : <> {`${simpleWord('usual', type).replace(/^t/, 'T')} is `}<b className={styles.strong}>{inHundred(now.usual)} in 100</b>.</>}</>
    } else {
      // The level that a change starts from may not be told yet: then the change is what it says.
      big = now.value !== null ? written(now.value, now.unit) : now.change !== null ? written(now.change, now.change_unit, { signed: true }) : big
      lead = <>{now.value === null && now.change !== null ? `${RESULT.changeAlone} ` : ''}{now.until ? `on ${rowDay(now.until, 'day')}. ` : ''}<Said pieces={now.says} /></>
    }
  }
  const facts: readonly Fact[] = 'over' in shown
    ? shown.over.map((over) => ({ id: `over-${over.from}`, value: <Of times={over.came} of={over.rows} what={rowWord(rowIs, over.rows)} />, label: <Said pieces={over.says} /> }))
    : [
        { id: 'miss', value: written(shown.miss, shown.unit), label: farOff(shown.rows, rowIs) },
        ...(against ? [{ id: 'against', value: shown.against === null ? <MissingValue reason={COUNTING} variant="label" /> : written(shown.against, shown.unit), label: farOffRival(against, type, rowIs) }] : []),
      ]
  return { big, lead, facts, over: RESULT.forecastSays }
}

/** The answer itself, by its kind: what opens the page. */
export default function MainCard({ answer, alone }: { answer: Answer; alone: boolean }) {
  const card = linkFacts(answer) ?? afterFacts(answer) ?? forecastFacts(answer)
  const { now, final_test: apart } = answer
  const over = card?.over ?? null
  const learnedAll = now && !('happening' in now) && apart?.from !== undefined
  return (
    <section aria-label="The answer" className={`${styles.panel} ${styles.answer} ${alone ? styles.alone : ''}`} data-answer={answer.type}>
      {card ? (
        <>
          <div className={styles.now}>
            {over ? <p className={styles.over}>{over}</p> : null}
            <p className={styles.big} data-big="">{card.big}</p>
            {card.lead ? <p className={styles.lead}>{card.lead}</p> : null}
          </div>
          {card.facts.length ? (
            <div className={styles.facts}>
              {card.facts.map(({ id, value, label }) => (
                <div key={id} data-fact={id}>
                  <p className={styles.value}>{value}</p>
                  <p className={styles.label}>{label}</p>
                </div>
              ))}
            </div>
          ) : null}
          {now && 'things' in now ? <NowOfMany now={now} /> : null}
          {now && 'happening' in now ? <p className={`${styles.fine} ${styles.note}`}><Said pieces={now.says} />{now.happening.length ? ` ${now.happening.join(', ')}${now.how_many > now.happening.length ? `. ${count(now.how_many)} in all` : ''}.` : ''}</p> : null}
          {learnedAll ? <p className={`${styles.fine} ${styles.note}`} data-live="">{RESULT.liveReadsAll}</p> : null}
        </>
      ) : <MissingValue reason={unavailableWord(answer, 'shown')} variant="label" />}
    </section>
  )
}
