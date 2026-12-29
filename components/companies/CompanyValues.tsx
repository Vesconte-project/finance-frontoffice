import type { CSSProperties } from 'react'
import MissingValue from '@/components/ui/MissingValue'
import type { ChosenFigure } from '@/lib/companies/choice'
import type { Company } from '@/lib/companies/contract'
import { FIGURE_WORDS, MISSING_WORD } from '@/lib/companies/figures'
import { NO_DIVIDEND } from '@/lib/dividend'
import { writeOwn } from '@/lib/companies/format'
import { standing } from '@/lib/companies/order'
import { cn } from '@/lib/utils'
import { hue } from './FigureTile'
import { useShared } from './shared'
import styles from './List.module.css'

/** How the order counts a column: not at all, as the only figure, or as one of several. */
export type Counts = 'no' | 'alone' | 'among'

/** One company's value in each chosen figure, with a bar once two figures make the order. */
export default function CompanyValues({ company, chosen, counts }: { company: Company; chosen: readonly ChosenFigure[]; counts: (figure: ChosenFigure) => Counts }) {
  return (
    <span className={styles.values} data-values="">
      {chosen.map((figure) => <Value key={figure.key} company={company} figure={figure} counts={counts(figure)} />)}
    </span>
  )
}

function Value({ company, figure, counts }: { company: Company; figure: ChosenFigure; counts: Counts }) {
  const { catalogue } = useShared()
  const { key, direction } = figure
  const { name } = FIGURE_WORDS[key]
  const { value, reason } = company.values[key] ?? { value: null, reason: null }
  const room = catalogue.longest(key)
  const written = value === null ? null : writeOwn(key, value)
  return (
    <span className={cn(styles.cell, counts === 'alone' && styles.lone)} data-long={room > 6 ? '' : undefined} data-words={written === NO_DIVIDEND ? '' : undefined} style={{ ...hue(figure), '--room': `${room}ch` } as CSSProperties}>
      {value === null ? (
        <MissingValue className={styles.missing} variant="label" subject={name} reason={MISSING_WORD[reason ?? 'unavailable']} />
      ) : (
        <>
          {counts === 'among' && direction ? <Bar number={standing(catalogue.spreads[key]!, value, direction).number} /> : null}
          <span className={styles.value}><span className="sr-only">{name}: </span>{written}</span>
        </>
      )}
    </span>
  )
}

/** Its key is its length, so another length grows in again. */
function Bar({ number }: { number: number }) {
  const width = `${number.toFixed(1)}%`
  return <span className={styles.bar} aria-hidden="true"><i key={width} style={{ width }} /></span>
}
