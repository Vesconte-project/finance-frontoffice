import { cn } from '@/lib/utils'
import styles from './MiniLine.module.css'

function trace(values: readonly (number | null)[], domain?: readonly [number, number], cuts: readonly number[] = []) {
  const known = values.filter((value): value is number => value !== null), [low, high] = domain ?? [Math.min(...known), Math.max(...known)]
  const y = (value: number) => 100 - ((value - low) / (high - low || 1)) * 100
  const path = values.map((value, index) => (value === null ? '' : `${index === 0 || values[index - 1] === null || cuts.includes(index) ? 'M' : 'L'}${((index / (values.length - 1)) * 100).toFixed(2)} ${y(value).toFixed(2)}`)).join('')
  return { path, y }
}

/**
 * A small line with no axis, for a row or a grid of small multiples. A missing value breaks
 * it. Give the same `domain` to lines that are compared, so one scale holds them all.
 *
 * Usage: `<MiniLine values={values} ariaLabel="Euro, last 12 months" />`
 */
export default function MiniLine({
  values,
  ariaLabel,
  domain,
  behind,
  cuts,
  className,
}: {
  /** Oldest first, evenly spaced; null where the source has none. */
  values: readonly (number | null)[]
  /** Left out when the row's own words already say it: the line is then decoration. */
  ariaLabel?: string
  domain?: readonly [number, number]
  /** Another line over the same dates, drawn faint behind on its own scale: only the shapes are compared. */
  behind?: readonly (number | null)[]
  /** The places of the values that are counted in another way than the ones before them: the line stops before each. */
  cuts?: readonly number[]
  className?: string
}) {
  const known = values.filter((value): value is number => value !== null)
  if (known.length < 2) return null
  const drawn = trace(values, domain, cuts)
  const last = values.at(-1)
  return (
    <span className={cn(styles.frame, className)} role={ariaLabel ? 'img' : undefined} aria-label={ariaLabel} aria-hidden={ariaLabel ? undefined : true} data-mini-line="">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className={styles.drawing} aria-hidden="true">
        {behind ? <path d={trace(behind).path} className={styles.behind} vectorEffect="non-scaling-stroke" /> : null}
        <path d={drawn.path} className={styles.line} vectorEffect="non-scaling-stroke" />
      </svg>
      {last !== null && last !== undefined ? <i className={styles.end} style={{ top: `${drawn.y(last)}%` }} /> : null}
    </span>
  )
}
