import styles from './Signed.module.css'

/**
 * The page is signed and dated where it ends, as Pietro Vesconte signed his charts. `day` is the day its facts were last
 * read at their sources (pages/figures.ts), not the day of the visit, so that it says how old they are.
 * It stands right after the Close: on a wide screen on the open sea at the foot of the chart, on a narrow one in a strip of
 * its own between the chart and its credit. It comes in when the names along the coast are written.
 */
export default function Signed({ day }: { day: string }) {
  return (
    <div className={styles.signed}>
      <div className={styles.hand}>
        <p className={styles.name}>Vesconte made this&nbsp;page, <span>{day}.</span></p>
        <p className={styles.after}>After Pietro Vesconte. His chart of 1311 is the oldest that survives signed and dated.</p>
      </div>
    </div>
  )
}
