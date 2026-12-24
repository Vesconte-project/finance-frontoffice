import { EXAMPLE_WORDS } from '@/lib/instruments/page'
import styles from './ExampleMark.module.css'

/**
 * Says that the figures of a page are invented. Usage: `<ExampleMark />`, in the band
 * (`InstrumentFrame`'s `example`) or beside a title.
 */
export default function ExampleMark() {
  return <strong className={styles.mark} data-example="">{EXAMPLE_WORDS}</strong>
}
