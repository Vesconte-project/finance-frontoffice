import type { CSSProperties } from 'react'
import { MOST_FIGURES, type Choice, type Phase } from '@/lib/companies/choice'
import { FIVE_AT_MOST } from '@/lib/companies/words'
import FigureTile from './FigureTile'
import { useShared } from './shared'
import type { Size } from './useSize'
import styles from './Figures.module.css'

/** Every figure on one line. In an order, on a computer, only the ones not chosen, by name. */
export default function Rail({ choice, phase, size, first }: { choice: Choice; phase: Phase; size: Size; first: boolean }) {
  const { catalogue } = useShared()
  const names = phase === 'ordered' && size === 'desk'
  const full = choice.chosen.length === MOST_FIGURES
  const figures = names ? catalogue.keys.filter((key) => !choice.chosen.some((figure) => figure.key === key)) : catalogue.keys
  if (names && full) return figures.length > 0 ? <p className={styles.most}>{FIVE_AT_MOST}</p> : null
  return (
    <div className={styles.rail} style={{ '--figures': catalogue.keys.length, '--per-line': Math.ceil(catalogue.keys.length / 2) } as CSSProperties} role="group" aria-label="Figures" data-names={names ? '' : undefined}>
      {figures.map((key) => (
        <FigureTile
          key={key}
          figure={key}
          choice={choice}
          place="rail"
          size={size}
          full={full && !choice.chosen.some((figure) => figure.key === key)}
          first={first}
        />
      ))}
    </div>
  )
}
