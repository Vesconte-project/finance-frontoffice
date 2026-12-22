import { cn } from '@/lib/utils'
import type { BoardEvent } from '@/lib/calendar-board'
import { MINIATURES, type DaySky, type SkyPath, type SkyShape } from '@/lib/calendar-sky'
import styles from './CalendarWeek.module.css'

/*
 * The constellations are pictures of a list that is always beside them, so they are hidden
 * from assistive technology: the list says every name, and says it once.
 */

const Paths = ({ paths }: { paths: SkyPath[] }) => paths.map((path) => <path key={`${path.sector} ${path.tone}`} data-sector={path.sector ?? undefined} data-tone={path.tone} d={path.d} />)

/** A day at a glance. The same days on the same scale, so a full Thursday looks full. */
export function Miniature({ size, paths }: { size: keyof typeof MINIATURES; paths: SkyPath[] }) {
  const { width, height } = MINIATURES[size]
  return <svg className={cn(styles.sky, styles.miniature)} data-size={size} viewBox={`0 0 ${width} ${height}`} aria-hidden="true"><Paths paths={paths} /></svg>
}

/** The open day: a circle large enough to carry a name can be pressed, and lights its row. */
export function DayConstellation({ sky, shape, lit, onPick }: { sky: DaySky; shape: SkyShape; lit: string | null; onPick: (event: BoardEvent) => void }) {
  return (
    <svg className={cn(styles.sky, styles.daySky)} data-shape={shape} viewBox={`0 0 ${sky.width} ${sky.height}`} aria-hidden="true">
      <Paths paths={sky.paths} />
      {sky.nodes.map(({ event, x, y, r, font, lines }) => (
        <g key={event.id} className={styles.node} data-sector={event.sector ?? undefined} data-own={event.own || undefined} data-lit={lit === event.id || undefined} data-node={event.symbol ?? undefined} onClick={() => onPick(event)}>
          <title>{event.name}</title>
          <circle className={styles.reach} cx={x} cy={y} r={Math.max(r, 13)} />
          <circle cx={x} cy={y} r={r} />
          {lines.map((line, index) => (
            <text key={line} x={x} y={(y + font * 0.35 + (index - (lines.length - 1) / 2) * font * 1.1).toFixed(1)} fontSize={font}>{line}</text>
          ))}
        </g>
      ))}
    </svg>
  )
}

export function SkeletonSky({ band = false }: { band?: boolean }) {
  return <span className={styles.ghostSky} data-band={band || undefined} aria-hidden="true"><i /><i /><i /></span>
}
