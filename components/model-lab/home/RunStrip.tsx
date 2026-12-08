import { formatDay } from '@/lib/format-date'
import { boardElement } from '@/lib/model-lab/board-elements'
import { formatMeasure, position, tickLabel, type Measure, type StripMark } from '@/lib/model-lab/run-strip'
import { cn } from '@/lib/utils'

/*
 * The run strip and its axis (round-3 Home, HomePhone and Runs). Lines are drawn in SVG; the
 * marks are positioned by percent so a dot stays round at every width. Ink for the axis, the
 * family's hue (or quiet ink) for the marks, so no mark reads as a verdict (FV-35).
 */

/** The chance range's hatch, in ink (`--line-strong`), never a family hue (FV-35): the legend's key and the strip's band. */
export const RANGE_HATCH = 'h-3 w-[18px] bg-[repeating-linear-gradient(135deg,var(--line-strong)_0_1px,transparent_1px_4px)]'

/** The check over a kept run (the board's tick). */
function KeptTick({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 12 12" aria-hidden="true" className={cn('h-2.5 w-2.5', className)}>
      <path d="M2 6.5 L5 9.2 L10 3" fill="none" stroke="var(--text)" strokeWidth="1.6" />
    </svg>
  )
}

/**
 * One thesis's runs on its group's scale: the 0 line, an earlier run as a ring, the latest as a
 * filled dot, and a check over each kept run. A run without a value in the measure (a set, an
 * unfinished run) has no mark: it is never drawn at 0. `band` is the served 90% range of the
 * latest run (`lineBand`), hatched under its dot with a cap at each end; the group's scale
 * already holds both ends.
 */
export function RunStrip({
  marks,
  measure,
  color,
  name,
  band = null,
  element = 'home.run-strip',
  track = true,
  stem = false,
  className,
}: {
  marks: readonly StripMark[]
  measure: Measure
  /** The thesis family's colour, or quiet ink. */
  color: string
  /** Starts the accessible name ("Recent winners…, points ahead of SPY…: Nov 26 −3.1, …"). */
  name: string
  /** The latest run's 90% range, low to high, in the measure's unit; null draws none. */
  band?: readonly [number, number] | null
  element?: string
  /** False where the row draws the scale's gridlines itself: no baseline and no 0 tick of the strip's own. */
  track?: boolean
  /** A bar from 0 to the latest run, in gain or loss ink, so the result reads from a distance. */
  stem?: boolean
  className?: string
}) {
  const zero = position(0, measure) * 100
  const range = (m: StripMark) => (m.latest && band ? ` with 90% range ${formatMeasure(band[0], measure.kind)} to ${formatMeasure(band[1], measure.kind)}` : '')
  const label = `${name}, ${measure.title.toLowerCase()}: ${marks.length ? marks.map((m) => `${formatDay(m.at) ?? ''} ${formatMeasure(m.value, measure.kind)}${range(m)}${m.kept ? ' kept' : ''}`).join(', ') : 'no run with one number'}`
  const from = band ? position(band[0], measure) * 100 : 0
  const to = band ? position(band[1], measure) * 100 : 0
  const last = stem ? marks.find((m) => m.latest) ?? null : null
  const lastAt = last ? position(last.value, measure) * 100 : zero
  return (
    <span role="img" aria-label={label} className={cn('relative block h-7 w-full', className)} data-strip-marks={marks.length} {...boardElement(element)}>
      <svg aria-hidden="true" className={cn('absolute inset-0 h-full w-full overflow-visible', !track && 'hidden')} preserveAspectRatio="none" viewBox="0 0 100 28">
        <line x1="0" y1="16" x2="100" y2="16" stroke="var(--line)" vectorEffect="non-scaling-stroke" />
        <line x1={zero} y1="7" x2={zero} y2="25" stroke="var(--line-strong)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
      </svg>
      <span aria-hidden="true" className="absolute inset-y-0 w-0" style={{ left: `${zero}%` }} data-zero="" />
      {last && last.value !== 0 ? (
        <span
          aria-hidden="true"
          className="lab-band-in absolute top-4 h-1.5 -translate-y-1/2 rounded-full"
          style={{ left: `${Math.min(zero, lastAt)}%`, width: `${Math.abs(lastAt - zero)}%`, background: `color-mix(in srgb, var(${last.value > 0 ? '--up' : '--down'}) 55%, transparent)` }}
          data-stem={last.value > 0 ? 'ahead' : 'behind'}
        />
      ) : null}
      {band ? (
        // End caps in the hatch's ink, so the band reads as an interval around the latest dot, not a spread of runs.
        <span aria-hidden="true" className={cn(RANGE_HATCH, 'lab-band-in', 'absolute top-4 w-auto -translate-y-1/2')} style={{ left: `${from}%`, width: `${to - from}%` }} data-band={`${band[0]}:${band[1]}`}>
          <span className="absolute inset-y-0 left-0 w-px bg-[var(--line-strong)]" data-band-cap="low" />
          <span className="absolute inset-y-0 right-0 w-px bg-[var(--line-strong)]" data-band-cap="high" />
        </span>
      ) : null}
      {marks.map((m, i) => {
        const x = position(m.value, measure) * 100
        return (
          <span key={m.testId} aria-hidden="true" className={cn('lab-mark-in', 'absolute top-4')} style={{ left: `${x}%`, ['--i' as string]: i }} data-mark={m.latest ? 'latest' : 'earlier'}>
            {m.kept ? <KeptTick className="absolute -top-[15px] left-0 -translate-x-1/2" /> : null}
            <span
              className={cn('absolute left-0 top-0 block -translate-x-1/2 -translate-y-1/2 rounded-full transition-[scale] duration-200 motion-reduce:transition-none', m.latest ? 'h-3 w-3 group-hover/row:scale-125 group-focus-visible/row:scale-125' : 'h-2 w-2 border-2 bg-[var(--surface)]')}
              style={m.latest ? { background: color, boxShadow: `0 0 0 4px color-mix(in srgb, ${color} 22%, transparent)` } : { borderColor: color }}
            />
          </span>
        )
      })}
    </span>
  )
}

/**
 * The group's axis over the strip column: the measure's name, then its ticks with 0 in ink.
 * `zeroLabel` writes the benchmark's symbol at 0 ("SPY"): the scale is points ahead of that
 * benchmark, so its name is the scale's origin. `bare` leaves the name to the band it sits in.
 */
export function StripAxis({ measure, element = 'home.strip-axis', zeroLabel, bare = false, className }: { measure: Measure; element?: string | null; zeroLabel?: string | null; bare?: boolean; className?: string }) {
  return (
    <span className={cn('block w-full', className)} {...(element ? boardElement(element) : {})}>
      {/* Never cut. Wide: it wraps over the strip. Phone: one line, running on over the empty Latest and Kept heads of its row. */}
      {bare ? null : <span className="block text-caption leading-tight text-content-secondary max-sm:whitespace-nowrap sm:text-[13px] sm:font-medium sm:text-content-primary">{measure.title}</span>}
      <span role="img" aria-label={`${measure.title}, scale ${tickLabel(measure.min, measure.kind)} to ${tickLabel(measure.max, measure.kind)}`} className={cn('relative block h-5 w-full', !bare && 'mt-0.5')}>
        {measure.ticks.map((t) => {
          const x = position(t, measure) * 100
          // The narrowest phones keep the ends and 0; from 360 px every tick is written.
          const end = t === measure.min || t === measure.max || t === 0
          const origin = t === 0 && zeroLabel
          return (
            <span key={t} aria-hidden="true" className={cn('absolute top-0 flex -translate-x-1/2 flex-col items-center', !end && 'max-[359px]:hidden')} style={{ left: `${x}%` }}>
              <span className={cn('font-mono text-[12px] leading-none', t === 0 ? 'text-content-primary' : 'text-content-muted', origin && 'font-medium')}>{origin ? zeroLabel : tickLabel(t, measure.kind)}</span>
              <span className={cn('mt-0.5 block h-1.5 bg-[var(--line-strong)]', origin ? 'w-0.5 bg-[var(--text)]' : 'w-px')} data-zero={t === 0 ? '' : undefined} />
            </span>
          )
        })}
      </span>
    </span>
  )
}

/** The measure's number, in gain or loss ink, with its sign: "+11.7" (points) or "+25.1%". */
export function MeasureValue({ value, kind, className }: { value: number; kind: Measure['kind']; className?: string }) {
  return <span className={cn('font-mono tabular-nums', value > 0 ? 'text-[var(--up-ink,var(--up))]' : value < 0 ? 'text-[var(--down)]' : 'text-content-primary', className)}>{formatMeasure(value, kind)}</span>
}

export { KeptTick }
