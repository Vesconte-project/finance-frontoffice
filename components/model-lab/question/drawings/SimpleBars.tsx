import { drawn } from '@/lib/model-lab/question/numbers'
import type { Answer } from '@/lib/model-lab/question/types'
import { DRAWING_WORDS, capital, missOf, ownWord, simpleWord, unavailableWord } from '@/lib/model-lab/question/words'
import BarRows from './BarRows'
import styles from './drawings.module.css'

/** "Against the simple answers": how far off each one was. A relation and what happens after have none. */
export type SimpleBarsProps = Readonly<{ answer: Answer }>

export default function SimpleBars({ answer }: SimpleBarsProps) {
  const { against, type, period } = answer
  if (!against || type === 'link' || type === 'after' || !against.list.some((one) => one.miss !== null)) return null
  // Misses that are near each other need one place more than the page writes elsewhere.
  const places = against.unit === 'points' || against.unit === 'percent' ? 3 : undefined
  const row = (key: string, name: string, miss: number | null, own = false) => ({ key, name, value: miss, word: miss === null ? unavailableWord(answer, 'against') : drawn(miss, against.unit, { places }), own })
  return (
    <section className={styles.bars} data-simple-bars="">
      <header><h2>{DRAWING_WORDS.against}</h2><p>{missOf(against.unit, against.rows, period?.row_is ?? 'day')}</p></header>
      <BarRows label={DRAWING_WORDS.against} rows={[row('own', ownWord(type), against.own, true), ...against.list.map((one) => row(one.line ?? one.name, capital(simpleWord(one.name, type, one.called)), one.miss))]} />
    </section>
  )
}
