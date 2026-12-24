import { APPLE_YEARS } from '../apple-accounts'
import Themed from './Themed'
import styles from './ApplePlan.module.css'

/**
 * Apple Park, cut level through the centre of the ring: the photograph above the line, the survey below it.
 * Along the drawn half of the building Apple's sales are written the way ports are written on a sea chart, at right
 * angles to the shore and never upside down, in the order of the years. The last year is the level line itself.
 *
 * Everything is placed in the plan's own units, counted from the middle of the page. The files were cut to the same
 * numbers, with the drawing left out under each figure, so a change here needs the files made again.
 */
type Plan = { left: number; width: number; height: number; level: number; radius: number; first: number; step: number; from: number; tick: number; gap: number }

const DESK: Plan = { left: -960, width: 1920, height: 856, level: 372, radius: 330, first: 176, step: 9.75, from: 2009, tick: 9, gap: 15 }
const PHONE: Plan = { left: -320, width: 640, height: 502, level: 188, radius: 150, first: 134, step: 88 / 9, from: 2016, tick: 6, gap: 10 }

const BEFORE = APPLE_YEARS.slice(0, -1)
const LAST = APPLE_YEARS.at(-1)!
const GREAT = `$${(LAST.sales / 1000).toFixed(2)}B`
const WHAT = 'Apple’s sales, year to September 26, 2026'
/** Where it breaks when it takes two lines. */
const AT = WHAT.indexOf(' September')

/** Three figures, as the company's page writes its chart: $42.9B, $416B. */
const billions = (millions: number) => `$${millions < 100_000 ? (millions / 1000).toFixed(1) : Math.round(millions / 1000)}B`

function Shore({ level, radius, first, step, from, tick, gap }: Plan) {
  return BEFORE.filter(({ fiscalYear }) => fiscalYear >= from).map(({ fiscalYear, sales }, at) => {
    const angle = first - at * step
    const side = angle > 90 ? -1 : 1
    return (
      <g key={fiscalYear} transform={`translate(0 ${level}) rotate(${(side < 0 ? angle - 180 : angle).toFixed(2)})`}>
        <line x1={side * (radius + 2)} x2={side * (radius + tick)} />
        <text x={side * (radius + gap)} dy=".35em" textAnchor={side < 0 ? 'end' : 'start'}>
          <tspan className={styles.year}>{fiscalYear}</tspan> {billions(sales)}
        </text>
      </g>
    )
  })
}

function Half({ name, plan, className, children }: { name: string; plan: Plan; className?: string; children?: React.ReactNode }) {
  const { left, width, height, level } = plan
  return (
    <div className={`${styles.plan} ${className}`}>
      <Themed name={name} width={width} height={level} className={styles.photograph} alt="The northern half of Apple Park from straight above: half of a perfect ring, with its garden inside and streets beyond the trees." />
      <Themed name={`${name}-lines`} type="svg" width={width} height={height - level} className={styles.drawing} alt="The southern half of the same ring, drawn in fine lines: walls, paths, streets and roofs." />
      <svg className={styles.figures} viewBox={`${left} 0 ${width} ${height}`} role="group" aria-label="Apple’s sales by fiscal year">
        <Shore {...plan} />
        {children}
      </svg>
    </div>
  )
}

export default function ApplePlan() {
  return (
    <>
      <Half name="survey-apple" plan={DESK} className={styles.desk}>
        <text x="345" y={DESK.level + 66}><tspan className={styles.year}>{LAST.fiscalYear}</tspan></text>
        <text className={styles.great} x="393" y={DESK.level + 66} textLength="271">{GREAT}</text>
        <text className={`${styles.what} ${styles.inOne}`} x="396" y={DESK.level + 94} textLength="268">{WHAT}</text>
        <text className={`${styles.what} ${styles.inTwo}`} y={DESK.level + 94} textAnchor="end">
          <tspan x="664">{WHAT.slice(0, AT)}</tspan><tspan x="664" dy="23">{WHAT.slice(AT)}</tspan>
        </text>
      </Half>
      <Half name="survey-apple-phone" plan={PHONE} className={styles.phone} />
      <p className={styles.last}>
        <span className={styles.year}>{LAST.fiscalYear}</span>
        <strong>{GREAT}</strong>
        {WHAT}
      </p>
    </>
  )
}
