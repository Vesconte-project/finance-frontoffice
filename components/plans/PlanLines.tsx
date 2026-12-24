import type { CSSProperties, ReactNode } from 'react'
import type { PlanRowState } from '@/lib/account/model'
import { PLAN_STOPS, describeYears, yearsText, type Years } from '@/lib/plans'
import { cn } from '@/lib/utils'
import { PLAN_LINES } from './lines'
import styles from './PlanLines.module.css'

/** Years drawn one by one: the longest reach with a length. `all` has none, so its lines run off the edge unmarked. */
const COUNTED = Math.max(...PLAN_STOPS.map(({ years }) => (years === 'all' ? 0 : years)))
const YEARS = Array.from({ length: COUNTED }, (_, index) => index + 1)

/*
 * The fan, at its real size: 44 px between lines. The ring stands half-way between two lines, so none
 * of them goes on from the plan's own stem, and the five leave it side by side, never on top of
 * each other. The stylesheet holds the same three numbers (--pitch, --ring, --limb).
 */
const PITCH = 44
const RING = 2.5
const FAN = 88
const STRAND = 2.5
const strand = (index: number) => {
  const from = RING * PITCH + (index - (PLAN_LINES.length - 1) / 2) * STRAND
  const to = (index + 1) * PITCH
  return `M0 ${from}H4C${FAN * 0.56} ${from} ${FAN * 0.4} ${to} ${FAN} ${to}`
}

export type PlanLinesRow = Readonly<{
  key: string
  label: ReactNode
  /** `open`: a branch and a full mark. `plan`: closed. `not-open`: open to nobody yet. Left out: the stem goes by. */
  state?: PlanRowState
  /** Its state or amount in words. The mark is never the only cue. */
  value?: ReactNode
  action?: ReactNode
}>

type Props = Readonly<{
  /** Years of statements, `all`, or null while the plan loads. Changing it moves the lines from one reach to the other. */
  reach: Years | null
  /** Whose reach this is, in the description: "This account". */
  whose: string
  /** What the stem goes on to. */
  rows?: readonly PlanLinesRow[]
  className?: string
}>

/**
 * How far back a plan reads: from its ring, five lines of a company's statements go back through the
 * years, one mark a year, and stop where the plan stops or run off the edge. The ring's stem turns
 * down to what else the plan opens.
 *
 * It fits the width it is given (from 216 px), not the window's. Four properties are the caller's,
 * on `className` or any parent: `--plan-lines-bleed`, how far past its box the lines run (to the
 * window's edge, or through a panel's padding); `--plan-lines-ground`, the colour it stands on, for
 * a panel; and, without the fan, from 16rem, `--plan-lines-narrow-x0` and `--plan-lines-narrow-step`,
 * where the years start and how far apart they stand.
 */
export default function PlanLines({ reach, whose, rows = [], className }: Props) {
  const counted = reach === null ? 0 : reach === 'all' ? COUNTED : reach
  const drawnTo = (['open', 'plan'] as const).find((state) => rows.some((row) => row.state === state))
  const last = rows.findLastIndex((row) => row.state !== undefined && row.state === drawnTo)
  return (
    <div className={cn(styles.root, className)} data-plan-lines="">
      <div className={styles.sheet} data-stem={last >= 0 ? drawnTo : undefined}>
        <figure className={styles.figure} data-reach={reach ?? 'waiting'} style={{ '--reach': counted } as CSSProperties}>
          <figcaption className="sr-only">{describeYears(reach, whose, PLAN_LINES.map((line) => line.label))}</figcaption>
          <div className={styles.picture} aria-hidden="true">
            <div className={styles.scale}>
              <span className={styles.today}>Today</span>
              {PLAN_STOPS.map((stop) => (
                <span
                  key={stop.key}
                  className={styles.stop}
                  data-years={stop.years}
                  data-mine={stop.years === reach ? '' : undefined}
                  style={stop.years === 'all' ? undefined : ({ '--n': stop.years } as CSSProperties)}
                >
                  <b>{yearsText(stop.years)}</b>
                  <span>{stop.label}</span>
                </span>
              ))}
            </div>
            <div className={styles.lines}>
              {PLAN_LINES.map((line, index) => (
                <div key={line.key} className={styles.line} style={{ '--tone': line.tone, '--i': index } as CSSProperties}>
                  <svg className={styles.peel} viewBox="0 0 25 18"><path d="M1 0C1 10 6 17 16 17H25" pathLength={1} /></svg>
                  <span className={styles.lineName}>{line.label}</span>
                  <i className={styles.beyond} />
                  <span className={styles.track}><i className={styles.open} /></span>
                  {YEARS.map((year) => (
                    <i key={year} className={styles.year} data-mark={line.mark} data-open={year <= counted ? '' : undefined} style={{ '--n': year } as CSSProperties} />
                  ))}
                </div>
              ))}
              <svg className={styles.fan} viewBox={`0 0 ${FAN} ${PITCH * PLAN_LINES.length}`}>
                {PLAN_LINES.map((line, index) => (
                  <path key={line.key} d={strand(index)} pathLength={1} style={{ stroke: line.tone, '--i': index } as CSSProperties} />
                ))}
              </svg>
            </div>
            <i className={styles.upright} />
            <i className={styles.descent} />
            <i className={styles.ring} />
          </div>
        </figure>

        {rows.length > 0 ? (
          <dl className={styles.rows}>
            {rows.map((row, index) => (
              <div key={row.key} className={styles.row} data-plan-row={row.key} data-state={row.state} style={{ '--i': index } as CSSProperties}>
                <dt className={styles.rowLabel}>
                  <Limb state={row.state} joins={row.state !== undefined && row.state === drawnTo} passes={index < last} />
                  {row.label}
                </dt>
                {row.value === undefined ? null : <dd className={styles.value}>{row.value}</dd>}
                {row.action === undefined ? null : <dd className={styles.action}>{row.action}</dd>}
              </div>
            ))}
          </dl>
        ) : null}
      </div>
    </div>
  )
}

/** The piece of the drawing beside one row: the stem that goes on, the branch that joins, the row's mark. */
function Limb({ state, joins, passes }: { state?: PlanRowState; joins: boolean; passes: boolean }) {
  return (
    <span className={styles.limb} aria-hidden="true">
      <i className={styles.stem} data-on={joins || passes ? '' : undefined} />
      <i className={styles.past} data-on={passes ? '' : undefined} />
      <i className={styles.branch} data-on={joins ? '' : undefined} />
      {state ? <i className={styles.bud} data-state={state} /> : null}
    </span>
  )
}
