import { useLayoutEffect, useRef } from 'react'
import { hue } from '@/components/companies/FigureTile'
import type { Size } from '@/components/companies/useSize'
import MissingValue from '@/components/ui/MissingValue'
import { valueOf, type FigureKey } from '@/lib/companies/contract'
import { MISSING_WORD } from '@/lib/companies/figures'
import { writeOwn } from '@/lib/companies/format'
import { NO_DIVIDEND } from '@/lib/dividend'
import { branchOf, shortScaleOf } from '@/lib/watched/branch'
import { BRANCH_Y, DOT, FLAT_CELL, isFlat, isTight, numberCharacter } from '@/lib/watched/columns'
import type { WatchedFigure } from '@/lib/watched/figures'
import type { WatchedCompany } from '@/lib/watched/order'
import { NO_FIGURES } from '@/lib/watched/words'
import type { Column } from './columns'
import styles from './List.module.css'

/** The figures of one company, each in its column: where it stands and its value, or why it has none. */
export default function Cells({ one: { company }, figures, grown, columns, size, here }: {
  one: WatchedCompany
  figures: readonly WatchedFigure[]
  /** The figures whose branches draw themselves. */
  grown: readonly FigureKey[]
  columns: readonly Column[] | null
  size: Size
  /** The figures of every company have come. */
  here: boolean
}) {
  if (here && !company) {
    return (
      <div className={styles.parts}>
        <div role="cell" aria-colspan={figures.length} className={styles.none}>
          <MissingValue variant="label" reason={NO_FIGURES} className={styles.reason} />
        </div>
      </div>
    )
  }
  return (
    <div className={styles.parts}>
      {figures.map(({ key, slot }, index) => {
        const value = company && valueOf(company, key)
        const column = columns?.[index]
        return (
          <div key={key} role="cell" className={styles.cell} style={hue({ slot })} data-grows={grown.includes(key) ? '' : undefined}>
            {!company || !column ? null
              : value === null ? <Missing reason={MISSING_WORD[company.values[key]?.reason ?? 'unavailable']} column={column} flat={isFlat(size, figures.length)} />
                : isFlat(size, figures.length) ? <OnShortScale value={value} column={column} size={size} />
                  : <OnBranch value={value} column={column} size={size} />}
          </div>
        )
      })}
    </div>
  )
}

type Place = { value: number; column: Column; size: Size }

const sideOfMiddle = (value: number, middle: number | null) => (middle === null || value === middle ? 0 : value < middle ? -1 : 1)

/** The branch from the falling line to the value, with the number over the dot at its end. */
function OnBranch({ value, column: { key, cloud, width, middle, stem, nudge }, size }: Place) {
  const text = writeOwn(key, value)
  const at = cloud.xOf(value)
  const y = BRANCH_Y[size]
  const { path, left, crosses } = branchOf({ stem, at, y, width, text: text.length * numberCharacter(size, width), side: sideOfMiddle(value, middle) })
  return (
    <>
      <svg className={styles.branch} style={{ left: nudge }} width={width} aria-hidden="true">
        <path d={path} pathLength="1" />
        <circle cx={at.toFixed(2)} cy={y} r={DOT[size]} />
      </svg>
      {text === NO_DIVIDEND
        ? <span className={styles.wording} data-tight={isTight(size, width) ? '' : undefined}>{text}</span>
        : <span className={styles.value} style={{ left }} data-tight={isTight(size, width) ? '' : undefined} data-crosses={crosses ? '' : undefined}>{text}</span>}
    </>
  )
}

/** With no room for a falling line: the number, and under it the company's dot on a scale of its own. */
function OnShortScale({ value, column: { key, cloud, width, stem, nudge }, size }: Place) {
  const text = writeOwn(key, value)
  const isWords = text === NO_DIVIDEND
  // Words take the lines they need, and the scale stands at the foot of the cell.
  const y = isWords ? FLAT_CELL - 2 * DOT[size] : BRANCH_Y[size]
  return (
    <>
      <svg className={styles.branch} style={{ left: nudge, ...(isWords && { top: 'auto', bottom: 0, height: FLAT_CELL }) }} width={width} aria-hidden="true">
        <path className={styles.scale} d={shortScaleOf(cloud, value, y, width)} />
        <path className={styles.middle} d={`M${stem} ${y - 5}v10`} />
        <circle cx={cloud.xOf(value).toFixed(2)} cy={y} r={DOT[size]} />
      </svg>
      <span className={isWords ? styles.wording : styles.value}>{text}</span>
    </>
  )
}

const ONE_LINE = 30

/** A company without the figure is off the scale: its reason stands in the middle of where the line would fall. */
function Missing({ reason, column: { width, stem }, flat }: { reason: string; column: Column; flat: boolean }) {
  const ref = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const words = ref.current
    if (!words) return
    words.style.left = '0px'
    words.toggleAttribute('data-long', words.offsetHeight > ONE_LINE)
    if (!flat) words.style.left = `${Math.max(0, Math.min(width - words.offsetWidth, stem - words.offsetWidth / 2)).toFixed(1)}px`
  }, [flat, reason, stem, width])
  return (
    <span ref={ref} className={styles.missing}>
      <MissingValue variant="label" reason={reason} className={styles.reason} />
    </span>
  )
}
