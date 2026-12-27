import { NO_DIVIDEND } from '@/lib/dividend'
import styles from './OwnFigure.module.css'

/** A company's own figure, as it is written. Words are set as words and take more lines in a narrow place; a number stays whole. */
export default function OwnFigure({ written }: { written: string }) {
  return written === NO_DIVIDEND ? <span className={styles.words} data-words="">{written}</span> : written
}
