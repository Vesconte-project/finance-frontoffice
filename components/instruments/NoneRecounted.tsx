import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import MissingValue from '@/components/ui/MissingValue'
import { RECOUNTED_ALONE, sinceWords, type OnlyRecounted } from '@/lib/instruments/recounted'
import styles from './NoneRecounted.module.css'

/** In the place of a block that has no figure yet, because each would be of two ways of counting: that, and since when. `room` is the one kept for the block. */
export default function NoneRecounted({ subject, recounted, title, room }: OnlyRecounted & { subject: string; title?: string; room?: string }) {
  return (
    <InstrumentPanel title={title} {...(room ? { state: 'notice', minHeight: room } : {})}>
      <MissingValue variant="label" subject={subject} reason={`${RECOUNTED_ALONE} ${sinceWords(recounted)}`} className={styles.why} />
    </InstrumentPanel>
  )
}
