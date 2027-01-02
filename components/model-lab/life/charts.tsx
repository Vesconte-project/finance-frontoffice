import type { Forecast, LineUnit, ModelItem, Model } from '@/lib/model-lab/life/read'
import { axisText, monthShort, monthWithYear, LIFE } from '@/lib/model-lab/life/words'
import styles from './life.module.css'

/** A wide drawing and one for a phone, so that letters keep their size. The stylesheet shows one of them. */
type Size = Readonly<{ W: number; H: number; narrow: boolean }>
const Both = ({ wide, phone, draw }: { wide: readonly [number, number]; phone: readonly [number, number]; draw: (size: Size) => React.ReactNode }) => (
  <>
    <div className={styles.desk}>{draw({ W: wide[0], H: wide[1], narrow: false })}</div>
    <div className={styles.phone}>{draw({ W: phone[0], H: phone[1], narrow: true })}</div>
  </>
)
const STEPS = [0.01, 0.02, 0.05, 0.1, 0.2, 0.25, 0.4, 0.5, 1, 2, 5, 10, 20, 25, 50, 100, 200, 500, 1000, 2000, 5000]
function scale(values: readonly number[], most: number, zero = false): Readonly<{ low: number; high: number; ticks: readonly number[]; places: number }> {
  const low = Math.min(...values, ...(zero ? [0] : [])), high = Math.max(...values), room = zero ? 0 : (high - low || Math.abs(high) * 0.1 || 1) * 0.08
  const step = STEPS.find((one) => (high - low + 2 * room) / one <= most) ?? (high - low) / most
  const first = Math.ceil((low - room) / step - 1e-9), last = Math.floor((high + room) / step + 1e-9)
  const ticks = Array.from({ length: Math.max(0, last - first) + 1 }, (_, i) => (first + i) * step)
  return { low: Math.min(low - room, ticks[0] ?? low), high: Math.max(high + room, zero ? (last + 1) * step : high), ticks: zero ? [...ticks, (last + 1) * step].filter((tick, i, all) => all.indexOf(tick) === i) : ticks, places: step >= 1 ? 0 : step === 0.25 || step < 0.1 ? 2 : 1 }
}

export type Point = Readonly<{ key: string; day: string; said: number; usual: number | null; came: number | null; waits: boolean }>
/** The forecasts of one thing, the oldest first. What waits has the simplest guess of the model, since the forecast gets its own only with what comes. */
export function pointsOf(forecasts: readonly Forecast[], now: ModelItem['now'], most = 12): readonly Point[] {
  return forecasts.flatMap((forecast) => {
    const [place] = forecast.places
    if (forecast.how_many !== 1 || !place || place.said === null || place.again) return []
    const day = (place.about?.last ?? place.until ?? place.moment).slice(0, 10)
    return [{ key: forecast.statement, day, said: place.said, usual: place.usual ?? (now?.statement === forecast.statement ? now.usual : null), came: place.state === 'came' ? place.came : null, waits: place.state === 'waiting' }]
  }).slice(0, most).reverse()
}

/** What it said, what came and the simplest guess, side by side in each time. */
export function BeforeChart({ points, unit, label }: { points: readonly Point[]; unit: LineUnit; label: string }) {
  const { low, high, ticks, places } = scale(points.flatMap((one) => [one.said, ...(one.usual === null ? [] : [one.usual]), ...(one.came === null ? [] : [one.came])]), 4)
  return (
    <Both wide={[760, 353]} phone={[330, 210]} draw={({ W, H, narrow }) => {
      // A few forecasts stand side by side from the left, as the next ones will.
      const left = 52, wide = Math.min((W - left - 10) / points.length, narrow ? 46 : 110)
      const x = (i: number) => left + (i + 0.5) * wide, y = (value: number) => 14 + (1 - (value - low) / (high - low || 1)) * (H - 50), bar = Math.min(26, wide * 0.62)
      return (
        <svg viewBox={`0 0 ${W} ${H}`} className={styles.plot} role="img" aria-label={label} fill="none">
          {points.map((one, i) => (one.waits ? <rect key={one.key} x={x(i) - wide / 2} y={6} width={wide} height={H - 32} className={styles.waitBand} /> : null))}
          {ticks.map((tick) => <g key={tick}><path d={`M${left} ${y(tick)}H${W - 8}`} className={styles.grid} /><text x={left - 7} y={y(tick) + 4} textAnchor="end" className={styles.axis}>{axisText(tick, unit, places)}</text></g>)}
          {points.map((one, i) => (
            <g key={one.key}>
              {i < points.length - 1 ? <path d={`M${x(i) + wide / 2} 8V${H - 26}`} className={styles.grid} /> : null}
              {one.came === null ? null : <path d={`M${x(i) - bar / 2} ${y(one.came)}H${x(i) + bar / 2}`} className={styles.cameLine} />}
              {one.usual === null ? null : <circle cx={x(i) - 4} cy={y(one.usual)} r={5} className={styles.guessDot} />}
              <circle cx={x(i) + 4} cy={y(one.said)} r={5.5} className={styles.saidDot} />
              {narrow && points.length >= 7 && i % 2 === points.length % 2 ? null : <text x={x(i)} y={H - 8} textAnchor="middle" className={styles.axis}>{monthShort(one.day)}</text>}
            </g>
          ))}
        </svg>
      )
    }} />
  )
}

/** How far off it was in each year of the past, beside the simplest guess. */
export function PastBars({ past }: { past: NonNullable<Model['past']> }) {
  const { high, ticks, places } = scale(past.years.flatMap((one) => [one.miss, one.usual_miss]), 3, true)
  return (
    <Both wide={[560, 210]} phone={[330, 180]} draw={({ W, H }) => {
      const left = 44, wide = (W - left - 6) / past.years.length, every = Math.ceil((past.years.length * 42) / (W - left))
      const x = (i: number) => left + (i + 0.5) * wide, y = (value: number) => 10 + (1 - value / high) * (H - 38), bar = wide * 0.34
      return (
        <svg viewBox={`0 0 ${W} ${H}`} className={styles.plot} role="img" aria-label="How far off in each year, this model and the simplest guess">
          {ticks.map((tick) => <g key={tick}><path d={`M${left} ${y(tick)}H${W - 4}`} className={styles.grid} /><text x={left - 7} y={y(tick) + 4} textAnchor="end" className={styles.axis}>{tick === 0 ? '0' : axisText(tick, 'index', places)}</text></g>)}
          {past.years.map((one, i) => (
            <g key={one.year}>
              <rect x={x(i) - bar - 1} y={y(one.miss)} width={bar} height={y(0) - y(one.miss)} rx={1.5} className={styles.ownBar} />
              <rect x={x(i) + 1} y={y(one.usual_miss)} width={bar} height={y(0) - y(one.usual_miss)} rx={1.5} className={styles.guessBar} />
              {i % every === 0 ? <text x={x(i)} y={H - 7} textAnchor="middle" className={styles.axis}>{one.year}</text> : null}
            </g>
          ))}
        </svg>
      )
    }} />
  )
}

const monthOf = (moment: string): number => Number(moment.slice(0, 4)) * 12 + Number(moment.slice(5, 7)) - 1
const MOST_MONTHS = 24

/** Every model on its own line, each forecast at the month it was made in. */
export function MonthChart({ models }: { models: readonly ModelItem[] }) {
  const marks = models.flatMap((model) => model.marks.map((one) => monthOf(one.said_at)))
  const last = Math.max(...marks), first = Math.max(Math.min(...marks), last - MOST_MONTHS + 1), months = last - first + 1
  const before = marks.filter((month) => month < first).length
  /** On a phone a January is its year, and the others are their month alone. */
  const name = (i: number, narrow: boolean) => { const month = first + i, day = `${Math.floor(month / 12)}-${String((month % 12) + 1).padStart(2, '0')}-01`; return narrow ? (month % 12 === 0 ? day.slice(0, 4) : monthShort(day)) : i === 0 || month % 12 === 0 ? monthWithYear(day) : monthShort(day) }
  const label = `${LIFE.byModel}. ${models.map((model) => `${model.name}: ${model.marks.length}`).join(', ')}`
  return (
    <>
      <Both wide={[1180, models.length * 34 + 36]} phone={[330, models.length * 46 + 38]} draw={({ W, H, narrow }) => {
        const left = narrow ? 14 : 250, step = narrow ? 46 : 34, every = Math.ceil((months * (narrow ? 40 : 52)) / (W - left - 30))
        const x = (i: number) => left + 14 + (months === 1 ? 0 : (i * (W - left - 44)) / (months - 1)), y = (row: number) => 8 + row * step + (narrow ? 28 : 12)
        return (
          <svg viewBox={`0 0 ${W} ${H}`} className={styles.plot} role="img" aria-label={label}>
            {models.map((model, row) => {
              const chars = narrow ? 44 : 34, short = model.name.length > chars ? `${model.name.slice(0, chars - 1)}…` : model.name
              return (
                <g key={model.id}>
                  <text x={0} y={narrow ? y(row) - 14 : y(row) + 4} className={styles.label}>{short}</text>
                  <path d={`M${x(0)} ${y(row)}H${x(months - 1)}`} className={styles.grid} />
                  {model.marks.map((one) => {
                    const i = monthOf(one.said_at) - first
                    if (i < 0) return null
                    return one.mark === 'waiting' ? <rect key={one.statement} x={x(i) - 6} y={y(row) - 6} width={12} height={12} rx={2.5} className={styles.waitBox} />
                      : <circle key={one.statement} cx={x(i)} cy={y(row)} r={one.mark === 'nearer' ? 6.5 : 5.7} className={one.mark === 'nearer' ? styles.saidDot : one.mark === 'same' ? styles.sameDot : styles.guessDot} />
                  })}
                </g>
              )
            })}
            {Array.from({ length: months }, (_, i) => (i % every === 0 && (i === months - 1 || i + every <= months - 1 || months - 1 - i > every / 2) ? <text key={i} x={x(i)} y={H - 6} textAnchor={i === 0 ? 'start' : i === months - 1 ? 'end' : 'middle'} className={styles.axis}>{name(i, narrow)}</text> : null))}
          </svg>
        )
      }} />
      {before ? <p className={styles.fine}>{before} older ones are in the list below.</p> : null}
    </>
  )
}
