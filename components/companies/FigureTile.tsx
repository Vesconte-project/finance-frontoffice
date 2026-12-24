import { Minus, Plus } from 'lucide-react'
import { useCallback, useId, useMemo, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react'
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
  const [lit, setLit] = useState(false)
  const chosen = choice.chosen.find((figure) => figure.key === key)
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
      <FigureFace figure={key} chosen={chosen !== undefined} full={full} onChoose={actions.choose} onRemove={actions.remove} onLit={setLit}>
        <FigureCloud figure={key} chosen={chosen} blank={choice.chosen.length === 0} lit={lit && !chosen && !full} place={place} size={size} rises={first} />
      </FigureFace>
      {chosen ? <FigureControls figure={chosen} choice={choice} size={size} place={place} /> : null}
    </div>
  )
}

/** A figure in the rail: its cloud, its name with the button that chooses or removes it, and what it is. */
export function FigureFace({ figure: key, chosen, full, verb = 'Choose', onChoose, onRemove, onLit, children, value, source }: {
  figure: FigureKey
  chosen: boolean
  full: boolean
  verb?: 'Choose' | 'Show'
  onChoose: (key: FigureKey) => void
  onRemove: (key: FigureKey) => void
  onLit?: (lit: boolean) => void
  /** The cloud. */
  children: ReactNode
  /** Under the name: the value of one company, and under its period where it comes from. */
  value?: ReactNode
  source?: ReactNode
}) {
  const spoken = useId()
  const { name, calculation, period, spoken: calculationAloud } = FIGURE_WORDS[key]
  return (
    <>
      <div
        className={styles.face}
        onPointerEnter={(event) => {
          if (event.pointerType !== 'touch') onLit?.(true)
        }}
        onPointerLeave={() => onLit?.(false)}
      >
        {children}
        <span className={styles.name} {...{ [LEG]: `name:${key}` }}>
          <FigureIcon figure={key} />
          <span>{name}</span>
          {chosen ? (
            <button type="button" className={styles.remove} aria-label={`Remove ${name}`} data-at={`remove:${key}`} data-once="" onClick={() => onRemove(key)}>
              <Minus aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              className={styles.choose}
              aria-label={`${verb} ${name}`}
              aria-describedby={spoken}
              aria-disabled={full || undefined}
              data-at={`choose:${key}`}
              data-once=""
              onFocus={(event) => onLit?.(event.target.matches(':focus-visible'))}
              onBlur={() => onLit?.(false)}
              onClick={() => onChoose(key)}
            >
              <Plus aria-hidden="true" />
            </button>
          )}
        </span>
        {value}
        <span className={styles.about} data-sourced={source ? '' : undefined} aria-hidden="true">
          <span className={styles.whole}>{calculation}</span>
          <span className={styles.period}>{capital(period)}</span>
        </span>
        {source}
      </div>
      <p className="sr-only" id={spoken}>{`${calculationAloud}, ${period}`}</p>
    </>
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
