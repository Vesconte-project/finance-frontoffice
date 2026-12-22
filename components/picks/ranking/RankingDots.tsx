'use client'

import { Lock } from 'lucide-react'
import { memo, useState, type CSSProperties } from 'react'
import { DOT_LAYOUTS, RANKING_TOP, dotAt, dotBox, type DotLayoutName } from '@/lib/ranking-board'
import styles from './RankingBoard.module.css'

type FieldProps = {
  layout: DotLayoutName
  /** Dots that exist, so a switch to a shorter ranking fades the rest instead of redrawing. */
  drawn: number
  count: number
  /** The marked company's place, from 1. */
  place: number | null
}

/** One dot per company. A new mark lights the dots between the last place and this one, in order. */
const Field = memo(function Field({ layout, drawn, count, place }: FieldProps) {
  const [trail, setTrail] = useState({ from: place, to: place })
  if (trail.to !== place) setTrail({ from: trail.to ?? place, to: place })
  const from = trail.from ?? 0
  const to = place ?? 0
  const span = Math.max(1, Math.abs(to - from))
  const shape = DOT_LAYOUTS[layout]
  return (
    <g>
      {Array.from({ length: drawn }, (_, index) => {
        const { x, y } = dotAt(shape, index)
        const travelled = index >= Math.min(from, to) && index <= Math.max(from, to)
        return (
          <circle
            key={index}
            className={styles.dot}
            cx={x}
            cy={y}
            r={shape.radius}
            data-top={index < RANKING_TOP ? '' : undefined}
            data-ahead={place !== null && index < place - 1 ? '' : undefined}
            data-off={index >= count ? '' : undefined}
            style={place !== null && travelled ? { transitionDelay: `${Math.round((Math.abs(index - from) / span) * 380)}ms` } : undefined}
          />
        )
      })}
    </g>
  )
})

/**
 * Every company of the ranking as a dot, in order: the top 25 in the accent, the rest quiet,
 * and the company being read ringed where it stands. The place it takes is in the words beside
 * it, so the picture is one image to assistive technology.
 */
export default function RankingDots({
  counts,
  count,
  layout,
  mark,
  pointed,
  locked,
  asOf,
}: {
  /** Every ranking's size, so the field is drawn once for all of them. */
  counts: readonly number[]
  count: number
  /** Null until the browser says which shape fits; the space is kept meanwhile. */
  layout: DotLayoutName | null
  mark: { name: string; place: number } | null
  /** The row under the pointer, from 0. */
  pointed: number | null
  locked: boolean
  asOf: string | null
}) {
  const ratio = (name: DotLayoutName) => {
    const { width, height } = dotBox(DOT_LAYOUTS[name], count)
    return `${width} / ${height}`
  }
  const shape = layout ? DOT_LAYOUTS[layout] : null
  const box = shape ? dotBox(shape, count) : null
  const marked = shape && mark ? dotAt(shape, mark.place - 1) : null
  const under = shape && pointed !== null ? dotAt(shape, pointed) : null

  return (
    <div className={styles.field} data-ranking-dots="">
      <svg
        className={styles.dots}
        viewBox={box ? `0 0 ${box.width} ${box.height}` : undefined}
        role="img"
        aria-label={`${count} companies in ranking order.${mark ? ` ${mark.name} is number ${mark.place}.` : ''}`}
        style={{ '--rail': ratio('rail'), '--band': ratio('band'), '--wide-band': ratio('wideBand') } as CSSProperties}
      >
        {layout && shape ? (
          <>
            <Field layout={layout} drawn={Math.max(...counts, count)} count={count} place={mark?.place ?? null} />
            {under ? <circle className={styles.pointed} cx={under.x} cy={under.y} r={shape.radius + 1.6} /> : null}
            {marked ? (
              <g className={styles.mark} style={{ transform: `translate(${marked.x}px, ${marked.y}px)` }} data-ranking-mark={mark?.place}>
                <circle className={styles.markGround} r={shape.radius * 2.6} />
                <circle className={styles.markRing} r={shape.radius * 2.5} />
                <circle className={styles.markDot} r={shape.radius} />
              </g>
            ) : null}
          </>
        ) : null}
      </svg>
      <p className={styles.caption}>
        <span className={styles.captionTop}>
          {locked ? <Lock className={styles.captionLock} strokeWidth={2} aria-hidden="true" /> : null}
          Top {RANKING_TOP}
        </span>
        <span>
          <strong>{count}</strong> companies{asOf ? <span className={styles.captionDate}> · {asOf}</span> : null}
        </span>
      </p>
    </div>
  )
}
