import styles from './TodaySorted.module.css'

/** The picture at rest for a page without JavaScript: the two kinds of grains and the border, laid beforehand (still.mjs). */
export default function Still() {
  return <span className={styles.still} aria-hidden="true"><i className={styles.won} /><i className={styles.lost} /><i className={styles.border} /></span>
}
