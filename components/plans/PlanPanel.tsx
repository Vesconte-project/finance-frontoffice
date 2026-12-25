import { Fragment } from 'react'
import { RingTick } from './marks'
import { PlanSlot } from './PlansReader'
import styles from './PlanPanel.module.css'
import type { PlanBox } from './words'

/** The names of our own things do not break over two lines. */
const whole = (words: string) => words.replace(/Correlation map|Model Lab/g, (name) => name.replace(' ', '\u00a0'))

/** One plan: the offer over the rule, what it opens under it. */
export default function PlanPanel({ box }: Readonly<{ box: PlanBox }>) {
  const nameId = `plan-${box.id}`
  return (
    <section className={styles.panel} aria-labelledby={nameId} data-plan={box.id}>
      <h2 id={nameId} className={styles.name}>{box.name}</h2>
      <p className={styles.whom}>{whole(box.forWhom)}</p>
      <div className={styles.offer}>
        <p className={styles.price}>
          <span className={styles.amount}>{box.price}</span>
          {box.period ? <span className={styles.period}> {box.period}</span> : null}
        </p>
        <div className={styles.slot}><PlanSlot id={box.id} /></div>
      </div>
      <div className={styles.opens}>
        {box.everythingIn ? (
          <p className={styles.everything}>
            {box.everythingIn.split(/(?<=\.) /).map((sentence) => <Fragment key={sentence}><span>{whole(sentence)}</span> </Fragment>)}
          </p>
        ) : null}
        <ul className={styles.list} role="list">
          {box.lines.map(({ lead, rest }) => (
            <li key={lead}>
              <RingTick />
              <span><strong>{lead}</strong>{rest ? ` ${whole(rest)}` : null}</span>
            </li>
          ))}
        </ul>
        {box.note ? <p className={styles.note}>{whole(box.note)}</p> : null}
      </div>
    </section>
  )
}
