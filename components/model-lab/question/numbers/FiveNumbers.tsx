import { useId } from 'react'
import { ChevronRight } from 'lucide-react'
import MissingValue from '@/components/ui/MissingValue'
import type { FiveNumber, FiveNumbersProps } from '@/lib/model-lab/question/types'
import { COUNTING } from '@/lib/model-lab/question/words'
import RangeStrip from './RangeStrip'
import styles from './FiveNumbers.module.css'

/** The part of "Behind this answer" that says how a number was made. */
const PART: Readonly<Partial<Record<FiveNumber['id'], string>>> = { luck: 'part-luck', range: 'part-luck', next: 'part-luck', cases: 'part-luck', 'one-case': 'part-cases' }

/**
 * How far to trust an answer: five numbers in their fixed order, each one a sentence that opens its part of
 * "Behind this answer". No colour, and no word that judges. A number that is not there is the dashed mark.
 * What comes as children stands under the five: the second way in which an answer is measured.
 */
export default function FiveNumbers({ five, heading: Heading = 'h2', counting = false, partsOf = '', children }: FiveNumbersProps) {
  const id = useId()
  return (
    <section className={styles.five} aria-labelledby={id} aria-busy={counting || undefined} data-five-numbers="">
      <Heading id={id} className={styles.title}>{five.title}</Heading>
      <ol className={styles.list}>
        {five.numbers.map(({ id: key, name, value, says, strip, href }, index) => {
          const missing = counting ? COUNTING : 'missing' in value ? value.missing : null
          return (
            <li key={key} data-number={key}>
              <a href={href ?? `${partsOf}#${PART[key]}`} className={styles.row}>
                <span className={styles.place} aria-hidden="true">{index + 1}</span>
                <span className={styles.name}>{name}<span className="sr-only">: </span></span>
                <span className={styles.value}>
                  {missing !== null ? <MissingValue variant="label" reason={missing} className={styles.missing} /> : 'number' in value ? <>{value.number}{value.unit ? <small> {value.unit}</small> : null}</> : null}
                  <span className="sr-only">. </span>
                </span>
                <ChevronRight className={styles.go} size={14} aria-hidden="true" />
                {strip && !counting ? <RangeStrip {...strip} /> : null}
                {says ? <span className={styles.says}>{says}</span> : null}
              </a>
            </li>
          )
        })}
      </ol>
      {children ? <div className={styles.foot}>{children}</div> : null}
    </section>
  )
}
