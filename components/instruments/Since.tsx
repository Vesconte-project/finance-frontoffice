import styles from './Since.module.css'

/**
 * The day a change is measured from, "since Apr 12, 2001", beside a change whose period is named somewhere else: the head of its
 * column, the title of its list. Nothing where the change starts when its period does.
 *
 * Usage: `{formatInstrumentChange(change)}<Since late={change.late} />`
 */
export default function Since({ late }: { late: string | null | undefined }) {
  // The space stands outside: a box of its own would drop it.
  return late ? <> <small className={styles.since}>{late}</small></> : null
}
