import { changeTone, formatInstrumentChange } from '@/lib/instruments/format'
import type { Connection } from '@/lib/instruments/view'
import MiniLine from './MiniLine'
import styles from './LastYear.module.css'

/** The last 12 months of what a card reads, over those of the page's own subject. */
export default function LastYear({ name, mini, change, behind }: Pick<Connection, 'mini' | 'change'> & { name: string; behind?: { name: string; mini: NonNullable<Connection['mini']> } }) {
  if (!change) return null
  return (
    <div className={styles.year}>
      {mini ? (
        <>
          <MiniLine values={mini} behind={behind?.mini} className={styles.line} />
          <p className={styles.keys}><span><i />{name}</span>{behind ? <span data-behind=""><i />{behind.name}</span> : null}</p>
        </>
      ) : null}
      <p className={styles.change}><strong data-tone={changeTone(formatInstrumentChange(change), change.tone)}>{formatInstrumentChange(change)}</strong> {change.late ?? 'in 12 months'}</p>
    </div>
  )
}
