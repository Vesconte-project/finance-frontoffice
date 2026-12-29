'use client'

import ChartTable from '@/components/charts/ChartTable'
import MissingValue from '@/components/ui/MissingValue'
import { MISSING_REASON } from '@/lib/missing-value'
import { count, drawn } from '@/lib/model-lab/question/numbers'
import type { Answer } from '@/lib/model-lab/question/types'
import { DRAWING_WORDS, capital, chanceBin, rowWord } from '@/lib/model-lab/question/words'
import BarRows from './BarRows'
import styles from './drawings.module.css'

/** "How often it came, by what it said", for a yes or no. */
export type ChanceBarsProps = Readonly<{ answer: Answer }>

export default function ChanceBars({ answer }: ChanceBarsProps) {
  const { shown, period } = answer
  if (!shown || !('bins' in shown)) return null
  const { bins, bins_title: title } = shown
  return (
    <section className={styles.bars} data-chance-bars="">
      <header><h2>{title}</h2></header>
      <BarRows label={title} rows={bins.map((bin, index) => ({
        key: String(bin.from), name: <><span className={styles.wide}>When it said </span><span className={styles.narrow}>Said </span>{chanceBin(bin.from, bin.to)}</>,
        value: bin.rows ? bin.came / bin.rows : 0, word: `${count(bin.came)} of ${count(bin.rows)}`, own: index === bins.length - 1,
      }))} />
      <ChartTable caption={title} head={[DRAWING_WORDS.said, capital(rowWord(period?.row_is ?? 'day', 2)), DRAWING_WORDS.came, DRAWING_WORDS.alreadySo, DRAWING_WORDS.saidOnAverage]}
        rows={() => bins.map((bin) => ({ key: String(bin.from), cells: [chanceBin(bin.from, bin.to), count(bin.rows), count(bin.came), count(bin.already), bin.said_on_average === null ? <MissingValue key="said" variant="label" reason={MISSING_REASON.notCalculated} /> : drawn(bin.said_on_average, 'in_100', { places: 1 })] }))} />
    </section>
  )
}
