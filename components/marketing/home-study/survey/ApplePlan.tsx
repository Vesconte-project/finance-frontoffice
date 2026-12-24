import { APPLE_YEARS } from '../apple-accounts'
import Themed from './Themed'
import styles from './ApplePlan.module.css'

/**
 * Apple Park, cut level through the centre of the ring: the photograph above the line, the survey below it.
 * Along the drawn half of the building Apple's sales are written the way ports are written on a sea chart, at right
 * angles to the shore and never upside down, in the order of the years; the last one stands apart, on a line of its own.
 *
 * Everything is placed in the plan's own units, 1440 wide on a desk and 390 on a phone. The files were cut to the same
 * numbers, with the drawing left out under each figure, so a change here needs the files made again.
 */
type Plan = { width: number; height: number; cx: number; cy: number; radius: number; first: number; step: number; from: number; tick: number; gap: number }

const DESK: Plan = { width: 1440, height: 894, cx: 720, cy: 372, radius: 330, first: 176, step: 9, from: 2009, tick: 9, gap: 15 }
const PHONE: Plan = { width: 390, height: 478, cx: 195, cy: 214, radius: 150, first: 143, step: 106 / 9, from: 2016, tick: 6, gap: 10 }

const BEFORE = APPLE_YEARS.slice(0, -1)
const LAST = APPLE_YEARS.at(-1)!
export const GREAT = `$${(LAST.sales / 1000).toFixed(2)}B`

/** Three figures, as the company's page writes its chart: $42.9B, $416B. */
const billions = (millions: number) => `$${millions < 100_000 ? (millions / 1000).toFixed(1) : Math.round(millions / 1000)}B`

function Shore({ cx, cy, radius, first, step, from, tick, gap }: Plan) {
  return (
    <g className={styles.shore}>
      {BEFORE.filter(({ fiscalYear }) => fiscalYear >= from).map(({ fiscalYear, sales }, at) => {
        const angle = first - at * step
        const side = angle > 90 ? -1 : 1
        return (
          <g key={fiscalYear} transform={`translate(${cx} ${cy}) rotate(${(side < 0 ? angle - 180 : angle).toFixed(2)})`}>
            <line x1={side * (radius + 2)} x2={side * (radius + tick)} />
            <text x={side * (radius + gap)} dy="0.35em" textAnchor={side < 0 ? 'end' : 'start'}>
              <tspan className={styles.year}>{fiscalYear}</tspan>
              <tspan dx="0.5em">{billions(sales)}</tspan>
            </text>
          </g>
        )
      })}
    </g>
  )
}

function Ground({ name, plan }: { name: 'desk' | 'phone'; plan: Plan }) {
  const { width, height, cy } = plan
  return (
    <>
      <Themed name={`survey-apple-${name}`} width={width} height={cy} className={styles.photograph} alt="The northern half of Apple Park from straight above: half of a perfect ring, with its garden inside and streets beyond the trees." />
      <Themed name={`survey-apple-${name}-lines`} type="svg" width={width} height={height - cy} className={styles.drawing} alt="The southern half of the same ring, drawn in fine lines: walls, paths, streets and roofs." />
    </>
  )
}

export default function ApplePlan() {
  return (
    <>
      <div className={`${styles.plan} ${styles.desk}`}>
        <Ground name="desk" plan={DESK} />
        <svg className={styles.figures} viewBox={`0 0 ${DESK.width} ${DESK.height}`} role="group" aria-label="Apple’s sales by fiscal year">
          <Shore {...DESK} />
          <path className={styles.line} d={`M0 ${DESK.cy}H${DESK.width}M1104 ${DESK.cy}V${DESK.height}`} />
          <text className={styles.great} x="1116" y={DESK.cy + 62}>{GREAT}</text>
          <text className={styles.what} x="1119" y={DESK.cy + 92}>Apple’s sales, year to September 26, 2026</text>
        </svg>
      </div>
      <div className={`${styles.plan} ${styles.phone}`}>
        <Ground name="phone" plan={PHONE} />
        <svg className={styles.figures} viewBox={`0 0 ${PHONE.width} ${PHONE.height}`} role="group" aria-label="Apple’s sales by fiscal year">
          <Shore {...PHONE} />
          <path className={styles.line} d={`M0 ${PHONE.cy}H${PHONE.width}`} />
        </svg>
      </div>
    </>
  )
}
