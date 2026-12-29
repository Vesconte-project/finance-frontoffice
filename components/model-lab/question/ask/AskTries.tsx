import MissingValue from '@/components/ui/MissingValue'
import type { Ask } from '@/lib/model-lab/question/types'
import { ASK, gainText, inHundredOf, NOT_RUN, RUN_STATE_WORDS, triesSay } from '@/lib/model-lab/question/words'
import { MISSING_REASON } from '@/lib/missing-value'
import styles from './Ask.module.css'

/** The tries of this question, with the one that has not run yet. */
export default function AskTries({ tries }: Readonly<{ tries: Ask['tries'] }>) {
  const link = tries.rows.some((row) => row.shown?.unit === 'link')
  return (
    <section className={styles.panel} aria-labelledby="ask-tries">
      <h2 id="ask-tries" className={styles.h2}>{ASK.yourTries}</h2>
      <div className={styles.scroll} data-scroll-x="" data-lenis-prevent-horizontal="">
        <table className={styles.table}>
          <thead><tr><th scope="col">{ASK.tryNumber}</th>{tries.columns.map((name) => <th key={name} scope="col">{name}</th>)}<th scope="col" data-number="">{link ? ASK.link : ASK.resultColumn}</th><th scope="col" data-number="">{ASK.luckColumn}</th></tr></thead>
          <tbody>
            {tries.rows.map((row) => (
              <tr key={row.number}>
                <th scope="row">{row.number}</th>
                {tries.columns.map((name, i) => <td key={name}>{row.values[i]}</td>)}
                {row.shown ? <td data-number="">{gainText(row.shown.value, row.shown.unit)}</td> : <td data-number="" colSpan={2}><MissingValue variant="label" reason={row.state === 'not_run' ? NOT_RUN : RUN_STATE_WORDS[row.state]} /></td>}
                {row.shown ? <td data-number="">{row.luck ? inHundredOf(row.luck) : <MissingValue variant="label" reason={MISSING_REASON.notCalculated} />}</td> : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {tries.luck_counts > 1 ? <p className={styles.fine}>{triesSay(tries.luck_counts)}</p> : null}
    </section>
  )
}
