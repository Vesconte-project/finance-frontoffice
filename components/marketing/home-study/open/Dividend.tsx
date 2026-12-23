import ChartFrame, { ChartLabel, ChartPlot } from '@/components/stocks/research/ChartFrame'
import { COCA_COLA_YEARS } from './coca-cola'
import styles from './Dividend.module.css'

type Shape = { variant: 'wide' | 'compact'; width: number; height: number; right: number; top: number; base: number; /** A year's two columns together, and the gap between them. */ bar: number; between: number }

const SHAPES: readonly Shape[] = [
  { variant: 'wide', width: 900, height: 648, right: 806, top: 4, base: 614, bar: 38, between: 2 },
  { variant: 'compact', width: 350, height: 330, right: 276, top: 8, base: 304, bar: 13, between: 1 },
]

const MOST = Math.max(...COCA_COLA_YEARS.flatMap(({ earned, paid }) => [earned, paid]))
const LAST = COCA_COLA_YEARS.length - 1
const dollars = (value: number) => `$${value.toFixed(2)}`

function Plot({ shape }: { shape: Shape }) {
  const wide = shape.variant === 'wide'
  const left = (index: number) => (index / LAST) * (shape.right - shape.bar)
  const at = (value: number) => shape.base - (value / MOST) * (shape.base - shape.top)
  const latest = COCA_COLA_YEARS[LAST]!
  const column = (shape.bar - shape.between) / 2
  const short = (left(COCA_COLA_YEARS.findIndex(({ year }) => year === 2017)) + left(COCA_COLA_YEARS.findIndex(({ year }) => year === 2018)) + shape.bar) / 2
  const end = shape.right + (wide ? 14 : 10)
  return (
    <ChartPlot
      box={shape}
      variant={shape.variant}
      labels={
        <>
          {COCA_COLA_YEARS.map(({ year }, index) => (
            <span key={year}>
              {wide || year % 5 === 0 ? (
                <ChartLabel box={shape} x={wide || index ? left(index) + shape.bar / 2 : 0} y={shape.height} anchor={wide || index ? 'middle' : 'start'} baseline="end" tone="muted">{year}</ChartLabel>
              ) : null}
            </span>
          ))}
          <ChartLabel box={shape} x={end} y={at(latest.earned) - 4} anchor="start" baseline="start">
            <span className={styles.name} data-tone="earned"><span>Profit</span>{dollars(latest.earned)}</span>
          </ChartLabel>
          <ChartLabel box={shape} x={end} y={at(latest.paid) - 4} anchor="start" baseline="start">
            <span className={styles.name} data-tone="paid"><span>Dividend</span>{dollars(latest.paid)}</span>
          </ChartLabel>
          {wide ? (
            <ChartLabel box={shape} x={short} y={at(2.26)} baseline="end">
              <span className={styles.event}><span>In 2017 and 2018 the dividend</span><span>was more than the profit</span></span>
            </ChartLabel>
          ) : null}
        </>
      }
    >
      {COCA_COLA_YEARS.map(({ year, earned, paid }, index) => {
        const x = left(index)
        return (
          <g key={year}>
            <rect className={styles.earned} x={x} y={at(earned)} width={column} height={shape.base - at(earned)} />
            <rect className={styles.paid} x={x + column + shape.between} y={at(paid)} width={column} height={shape.base - at(paid)} />
          </g>
        )
      })}
      {wide ? <line className={styles.leader} x1={short} x2={short} y1={at(2.23)} y2={at(1.64)} /> : null}
      <line className={styles.zero} x1="0" x2={shape.right} y1={shape.base} y2={shape.base} />
    </ChartPlot>
  )
}

/** One share of Coca-Cola: each year's profit and, beside it, the dividend. */
export default function Dividend() {
  return (
    <ChartFrame className={styles.chart} ariaLabel={`Coca-Cola, profit and dividend for one share. ${COCA_COLA_YEARS.map(({ year, earned, paid }) => `${year}: ${dollars(earned)} and ${dollars(paid)}`).join('; ')}.`}>
      {SHAPES.map((shape) => <Plot key={shape.variant} shape={shape} />)}
    </ChartFrame>
  )
}
