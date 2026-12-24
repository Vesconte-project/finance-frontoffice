import { Minus, Plus } from 'lucide-react'
import { useCallback, useId, useMemo, useState, type CSSProperties, type PointerEvent } from 'react'
import type { ChosenFigure, Choice } from '@/lib/companies/choice'
import type { FigureKey } from '@/lib/companies/contract'
import { capital, FIGURE_WORDS } from '@/lib/companies/figures'
import CloudPlot from './CloudPlot'
import FigureControls from './FigureControls'
import FigureIcon from './FigureIcon'
import type { DrawnCloud } from './fly-clouds'
import { LEG } from './glide'
import { blankPaint, chosenPaint, pointedPaint, quietPaint } from './ink'
import { useShared } from './shared'
import { useSignal } from './signal'
import type { Size } from './useSize'
import styles from './Figures.module.css'

/** The colour a figure has while it is chosen. */
export const hue = (figure: Pick<ChosenFigure, 'slot'> | undefined) =>
  (figure ? { '--hue': `var(--figure-${figure.slot})` } : undefined) as CSSProperties | undefined

/**
 * One figure: its cloud, its name and, once chosen, its controls. It stands in the rail with the
 * others; in an order, on a computer, a chosen one stands over its own column.
 */
export default function FigureTile({ figure: key, choice, place, size, full, first }: {
  figure: FigureKey
  choice: Choice
  place: 'rail' | 'column'
  size: Size
  /** Five are chosen: this one can only wait. */
  full: boolean
  /** The page has just arrived: the dots leave their line. */
  first: boolean
}) {
  const { actions, explained, isHeld } = useShared()
  const spoken = useId()
  const [lit, setLit] = useState(false)
  const chosen = choice.chosen.find((figure) => figure.key === key)
  const { name, calculation, period, spoken: calculationAloud } = FIGURE_WORDS[key]
  const overIt = (event: PointerEvent) => {
    if (event.pointerType !== 'touch' && !isHeld()) explained.set(key)
  }
  return (
    <div
      className={styles.figure}
      style={hue(chosen)}
      data-figure={key}
      data-place={place}
      data-chosen={chosen ? '' : undefined}
      data-full={full ? '' : undefined}
      onPointerEnter={overIt}
      onPointerMove={overIt}
      onPointerLeave={() => explained.set(null)}
      onFocus={(event) => {
        if (event.target.matches(':focus-visible') && !event.target.matches('input')) explained.set(key)
      }}
      onBlur={() => explained.set(null)}
    >
      <div
        className={styles.face}
        onPointerEnter={(event) => {
          if (event.pointerType !== 'touch') setLit(true)
        }}
        onPointerLeave={() => setLit(false)}
      >
        <FigureCloud figure={key} chosen={chosen} blank={choice.chosen.length === 0} lit={lit && !chosen && !full} place={place} size={size} rises={first} />
        <span className={styles.name} {...{ [LEG]: `name:${key}` }}>
          <FigureIcon figure={key} />
          <span>{name}</span>
          {chosen ? (
            <button type="button" className={styles.remove} aria-label={`Remove ${name}`} data-at={`remove:${key}`} data-once="" onClick={() => actions.remove(key)}>
              <Minus aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              className={styles.choose}
              aria-label={`Choose ${name}`}
              aria-describedby={spoken}
              aria-disabled={full || undefined}
              data-at={`choose:${key}`}
              data-once=""
              onFocus={(event) => setLit(event.target.matches(':focus-visible'))}
              onBlur={() => setLit(false)}
              onClick={() => actions.choose(key)}
            >
              <Plus aria-hidden="true" />
            </button>
          )}
        </span>
        <span className={styles.about} aria-hidden="true">
          <span className={styles.whole}>{calculation}</span>
          <span className={styles.period}>{capital(period)}</span>
        </span>
      </div>
      <p className="sr-only" id={spoken}>{`${calculationAloud}, ${period}`}</p>
      {chosen ? <FigureControls figure={chosen} choice={choice} size={size} place={place} /> : null}
    </div>
  )
}

/** Apart from the tile, so that the company under the pointer moves its mark alone. */
function FigureCloud({ figure, chosen, blank, lit, place, size, rises }: {
  figure: FigureKey
  chosen: ChosenFigure | undefined
  blank: boolean
  lit: boolean
  place: 'rail' | 'column'
  size: Size
  rises: boolean
}) {
  const { catalogue, drawn, ink, pointed } = useShared()
  const mark = useSignal(pointed)
  const slot = chosen?.slot
  const tone = useMemo(() => {
    const paint = slot ? chosenPaint(ink, slot) : blank ? blankPaint(ink) : quietPaint(ink)
    return () => paint
  }, [blank, ink, slot])
  const litTone = useMemo(() => {
    const paint = pointedPaint(ink)
    return () => paint
  }, [ink])
  const onDrawn = useCallback((cloud: DrawnCloud | null) => {
    if (cloud) drawn.set(figure, cloud)
    else drawn.delete(figure)
  }, [drawn, figure])
  return (
    <CloudPlot
      figure={figure}
      together={place === 'rail' ? catalogue.keys : undefined}
      tone={tone}
      lit={lit && place === 'rail' ? litTone : null}
      mark={mark}
      rises={rises}
      scale={size === 'phone' ? 'small' : 'large'}
      onDrawn={onDrawn}
    />
  )
}
