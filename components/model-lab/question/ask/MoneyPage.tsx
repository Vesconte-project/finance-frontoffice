import Link from 'next/link'
import { buttonClass } from '@/components/ui/Button'
import { labHref } from '@/lib/model-lab/ia'
import { rowDay } from '@/lib/model-lab/question/numbers'
import type { Ask } from '@/lib/model-lab/question/types'
import { ASK, LEFT_BEHIND_WORDS } from '@/lib/model-lab/question/words'
import styles from './Ask.module.css'

/** A question about money, until it runs here: where it runs today, and what has to be chosen again there. */
export default function MoneyPage({ over }: Readonly<{ over: NonNullable<Ask['hand_over']> }>) {
  const days = [over.first_day && `from ${rowDay(over.first_day, 'day')}`, over.last_day && `to ${rowDay(over.last_day, 'day')}`].filter(Boolean).join(' ')
  return (
    <section className={styles.panel} aria-labelledby="ask-money" data-money="">
      <h2 id="ask-money" className={styles.h2}>{ASK.money}</h2>
      <p className={styles.reads}>{ASK.moneyWhy}</p>
      {/* The form of today takes no share and no day from its address, so nothing is said to come along. */}
      {over.symbols.length || days ? (
        <>
          <h3 className={styles.h3}>{ASK.moneyAgain}</h3>
          <dl className={styles.changes}>
            {over.symbols.length ? <div><dt>{ASK.moneyShares}, {over.symbols.length}</dt><dd>{over.symbols.join(', ')}</dd></div> : null}
            {days ? <div><dt>{ASK.moneyDays}</dt><dd>{days}</dd></div> : null}
          </dl>
        </>
      ) : null}
      {over.left_behind.length ? (
        <>
          <h3 className={styles.h3}>{ASK.moneyBehind}</h3>
          <dl className={styles.changes}>{over.left_behind.map((left) => <div key={left.line}><dt>{left.name}</dt><dd>{LEFT_BEHIND_WORDS[left.why]}</dd></div>)}</dl>
        </>
      ) : null}
      <Link href={labHref.newThesis()} className={buttonClass()}>{ASK.openMoney}</Link>
    </section>
  )
}
