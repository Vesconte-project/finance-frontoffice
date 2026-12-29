import MissingValue from '@/components/ui/MissingValue'
import type { Answer } from '@/lib/model-lab/question/types'
import { TECHNICAL_GROUPS, TECHNICAL_LINES, TECHNICAL_WORDS, TYPE_WORDS, againstWords, otherNames, unavailableWord } from '@/lib/model-lab/question/words'
import { otherTechnical, technicalLines } from './technical-lines'
import styles from './TechnicalNumbers.module.css'

/** Every technical number with its exact name, its value and one sentence. */
export type TechnicalNumbersProps = Readonly<{ answer: Answer }>

export default function TechnicalNumbers({ answer }: TechnicalNumbersProps) {
  const { technical, type, against } = answer
  if (!technical) return <MissingValue variant="label" reason={unavailableWord(answer, 'technical')} />
  const others = otherTechnical(type)
  return (
    <div data-technical-numbers="">
      <div className={styles.groups}>
        {technicalLines({ ...answer, technical }).map(({ group, lines }) => (
          <section key={group}>
            <h3>{TECHNICAL_GROUPS[group]}{group === 'luck' && against && (type === 'number' || type === 'yes_no') ? `, against ${againstWords(against.hardest, type)}` : ''}</h3>
            <dl>
              {lines.map(({ keys, name, values, says }) => (
                <div key={`${keys[0]}-${name}`} data-keys={keys.join(' ')}>
                  <dt>{name}</dt>
                  <dd className={styles.value} data-many={values.length > 2 ? '' : undefined}>{values.map((value, index) => (typeof value === 'string' ? <span key={index}>{value} </span> : <MissingValue key={index} variant="label" subject={name} reason={value.missing} />))}</dd>
                  <dd className={styles.says}>{says}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
      {others.length ? (
        <details className={styles.others}>
          <summary><span>{otherNames(others.length)}</span><span className={styles.see}>{TECHNICAL_LINES.others}</span></summary>
          <dl>
            {others.map((key) => (
              <div key={key}>
                <dt>{TECHNICAL_WORDS[key].name}</dt>
                <dd className={styles.says}>{TECHNICAL_WORDS[key].of.map((of) => TYPE_WORDS[of]).join(', ')}</dd>
                <dd className={styles.says}>{TECHNICAL_WORDS[key].says}</dd>
              </div>
            ))}
          </dl>
        </details>
      ) : null}
    </div>
  )
}
