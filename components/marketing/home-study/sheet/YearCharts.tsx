import type { CSSProperties } from 'react'
import ChartFrame, { ChartLabel, ChartPlot } from '@/components/stocks/research/ChartFrame'
import styles from './YearCharts.module.css'

type Shape = { variant: 'wide' | 'compact' | 'any'; width: number; height: number; right: number; top: number; base: number; bar: number }

const BIG: readonly Shape[] = [
  { variant: 'wide', width: 880, height: 510, right: 804, top: 6, base: 484, bar: 28 },
  { variant: 'compact', width: 318, height: 300, right: 262, top: 18, base: 274, bar: 9 },
]
const SMALL: Shape = { variant: 'any', width: 416, height: 194, right: 328, top: 20, base: 168, bar: 16 }

const at = (shape: Shape, max: number, value: number) => shape.base - (value / max) * (shape.base - shape.top)
/** The middle of a year's place; the first and last columns stand at the two ends of the axis. */
const middle = (shape: Shape, count: number, index: number) => shape.bar / 2 + (index / (count - 1)) * (shape.right - shape.bar)
const tone = (value: string) => ({ '--tone': value }) as CSSProperties

function Years({ shape, years, named }: { shape: Shape; years: readonly number[]; named: readonly number[] }) {
  return years.map((year, index) =>
    named.includes(year) ? (
      <ChartLabel key={year} box={shape} x={index === 0 ? 0 : middle(shape, years.length, index)} y={shape.height} anchor={index === 0 ? 'start' : 'middle'} baseline="end" tone="muted">
        {year}
      </ChartLabel>
    ) : null,
  )
}

/** A name and its amount beside the last year. */
function End({ shape, top, name, text }: { shape: Shape; top: number; name: string; text: string }) {
  return (
    <ChartLabel box={shape} x={shape.right + 10} y={top} anchor="start" baseline="start">
      <span className={styles.end}><span>{name}</span>{text}</span>
    </ChartLabel>
  )
}

const Zero = ({ shape }: { shape: Shape }) => <line className={styles.zero} x1="0" x2={shape.right} y1={shape.base} y2={shape.base} />

/** Every year's sales as a column, its profit inside it from the same zero line. The first and the last amount carry the unit, the others are billions too. */
export function SalesAndProfit({ ariaLabel, years, sales, profit, text }: { ariaLabel: string; years: readonly number[]; sales: readonly number[]; profit: readonly number[]; text: (value: number) => string }) {
  const last = years.length - 1
  const max = Math.max(...sales)
  return (
    <ChartFrame ariaLabel={ariaLabel}>
      {BIG.map((shape) => (
        <ChartPlot
          key={shape.variant}
          box={shape}
          variant={shape.variant}
          labels={
            <>
              <Years shape={shape} years={years} named={shape.variant === 'wide' ? years.filter((year) => year % 2 === 0) : [2007, 2013, 2019, 2026]} />
              {sales.map((value, index) =>
                index < last && (shape.variant === 'wide' || index === 0) ? (
                  <ChartLabel key={years[index]} box={shape} x={index === 0 ? 0 : middle(shape, years.length, index)} y={at(shape, max, shape.variant === 'compact' ? sales[2]! : value) - 6} anchor={index === 0 ? 'start' : 'middle'} baseline="end">
                    {index === 0 ? text(value) : Math.round(value / 1000)}
                  </ChartLabel>
                ) : null,
              )}
              <End shape={shape} top={at(shape, max, sales[last]!) - 4} name="Sales" text={text(sales[last]!)} />
              <End shape={shape} top={at(shape, max, profit[last]!) - 4} name="Profit" text={text(profit[last]!)} />
            </>
          }
        >
          {years.map((year, index) => {
            const left = middle(shape, years.length, index) - shape.bar / 2
            const [top, inside] = [at(shape, max, sales[index]!), at(shape, max, profit[index]!)]
            return (
              <g key={year}>
                <rect className={styles.sales} x={left} y={top} width={shape.bar} height={inside - top} />
                <rect className={styles.profit} x={left} y={inside} width={shape.bar} height={shape.base - inside} />
              </g>
            )
          })}
          <Zero shape={shape} />
        </ChartPlot>
      ))}
    </ChartFrame>
  )
}

/** One amount a year, the first and the last written. */
export function OneAmount({ ariaLabel, years, values, name, text }: { ariaLabel: string; years: readonly number[]; values: readonly number[]; name: string; text: (value: number) => string }) {
  const last = years.length - 1
  const max = Math.max(...values)
  return (
    <ChartFrame ariaLabel={ariaLabel}>
      <ChartPlot
        box={SMALL}
        labels={
          <>
            <Years shape={SMALL} years={years} named={[years[0]!, 2017, 2021, years[last]!]} />
            <ChartLabel box={SMALL} x={0} y={at(SMALL, max, values[0]!) - 12} anchor="start" baseline="end">{text(values[0]!)}</ChartLabel>
            <End shape={SMALL} top={at(SMALL, max, values[last]!) - 4} name={name} text={text(values[last]!)} />
          </>
        }
      >
        {values.map((value, index) => (
          <rect key={years[index]} className={styles.profit} x={middle(SMALL, years.length, index) - SMALL.bar / 2} y={at(SMALL, max, value)} width={SMALL.bar} height={SMALL.base - at(SMALL, max, value)} />
        ))}
        <Zero shape={SMALL} />
      </ChartPlot>
    </ChartFrame>
  )
}

/** Amounts over the years as lines filled to zero, the largest first so none hides another. */
export function Amounts({ ariaLabel, years, lines, text }: { ariaLabel: string; years: readonly number[]; lines: readonly { name: string; tone: string; values: readonly number[] }[]; text: (value: number) => string }) {
  const last = years.length - 1
  const max = Math.max(...lines.flatMap((line) => line.values))
  // The upper line's name stands over its point, the lower one's under it, so the two never meet.
  const names = lines.map((line, index) => <End key={line.name} shape={SMALL} top={at(SMALL, max, line.values[last]!) + (index === 0 ? -36 : -2)} name={line.name} text={text(line.values[last]!)} />)
  return (
    <ChartFrame ariaLabel={ariaLabel}>
      <ChartPlot box={SMALL} labels={<><Years shape={SMALL} years={years} named={[years[0]!, 2019, 2023, years[last]!]} />{names}</>}>
        {lines.map((line) => {
          const points = line.values.map((value, index) => `${((index / last) * (SMALL.right - 4)).toFixed(1)} ${at(SMALL, max, value).toFixed(1)}`)
          return (
            <g key={line.name} style={tone(line.tone)}>
              <path className={styles.area} d={`M0 ${SMALL.base}L${points.join('L')}V${SMALL.base}Z`} />
              <path className={styles.line} d={`M${points.join('L')}`} />
              <circle className={styles.dot} cx={SMALL.right - 4} cy={at(SMALL, max, line.values[last]!)} r="4" />
            </g>
          )
        })}
        <Zero shape={SMALL} />
      </ChartPlot>
    </ChartFrame>
  )
}
