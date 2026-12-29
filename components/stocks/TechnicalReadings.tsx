import type { CSSProperties } from 'react'
import MissingValue from '@/components/ui/MissingValue'
import { normalizeMoneyValue } from '@/lib/currency'
import { formatDay, formatFullDay, formatMonth } from '@/lib/format-date'
import { formatInstrumentValue, formatSignedInstrumentValue } from '@/lib/instruments/format'
import type { InstrumentUnit } from '@/lib/instruments/view'
import { MISSING_REASON } from '@/lib/missing-value'
import { distanceFromAverage, HISTORY_YEARS, historyStart, missingCause, STILL_OVER, usualRange, type TechnicalHistory, type TechnicalReadings, type TechnicalTimeframe } from '@/lib/technical-readings'
import styles from './TechnicalReadings.module.css'

export const UNIT: Record<TechnicalTimeframe, string> = { '1D': 'day', '1W': 'week', '1M': 'month' }
const PLAIN: InstrumentUnit = { kind: 'index' }

type Prices = { currency: string | null; /** The last day in them, or the first day of their last week. */ through: string | null; weekly: boolean }
/** The row whose history is drawn, by its key: `average50`, `rsi14`. */
type Choice = { chosen: string | null; onChoose: (key: string) => void }

/** "Dec 18, 2026", or "Week of Dec 14, 2026" when only weekly prices arrived. */
export function pricesThrough({ through, weekly }: Pick<Prices, 'through' | 'weekly'>, write: (day: string | null) => string | null = formatFullDay): string | null {
  const day = write(through)
  return day && weekly ? `Week of ${day}` : day
}

/** Under 1 of the currency, where cents would write a MACD as nothing: four decimals, and more where a price has fewer than three digits in them. */
export function priceUnit({ close, averages }: TechnicalReadings, currency: string | null): InstrumentUnit {
  const low = normalizeMoneyValue(Math.min(...[close, ...averages.map((row) => row.simple)].filter((value) => value !== null)), currency).value
  return { kind: 'money', currency: currency ?? '', decimals: low < 1 ? Math.min(8, Math.max(4, Math.ceil(-Math.log10(low)) + 2)) : undefined }
}

const TOO_SHORT = 'Not enough price history'
/** Why a reading is missing, in words; nothing where the prices do not say. */
function whyMissing(history: TechnicalHistory, key: Parameters<typeof missingCause>[1], timeframe: TechnicalTimeframe): string | undefined {
  const cause = missingCause(history, key), unit = UNIT[timeframe]
  if (cause === 'bars') return TOO_SHORT
  if (cause === 'volume') return `No volume on some or all of the 20 ${unit}s`
  return cause === 'still' ? `The close did not change in ${STILL_OVER} ${unit}s` : undefined
}

/** `failed`: the prices did not load, which is not a short history. */
function MissingReading({ subject, failed = false, detail, variant }: { subject: string; failed?: boolean; detail?: string; variant?: 'mark' | 'label' }) {
  return failed
    ? <MissingValue reason={MISSING_REASON.notLoaded} subject={subject} variant={variant} />
    : <MissingValue reason={MISSING_REASON.notCalculated} subject={subject} detail={detail} variant={variant} />
}

/** One reading for beside the price chart, with its day and its scale. */
export function RsiLine({ history, readings, timeframe, through, weekly, failed = false }: { history: TechnicalHistory; readings: TechnicalReadings; timeframe: TechnicalTimeframe; failed?: boolean } & Pick<Prices, 'through' | 'weekly'>) {
  const label = `RSI (14 ${UNIT[timeframe]}s)`
  const date = pricesThrough({ through, weekly }, formatDay)
  return (
    <dl className={styles.line} aria-label="Current research snapshot">
      <dt>{label}{date ? <small>{date}</small> : null}</dt>
      <dd>
        {readings.rsi14 === null
          ? <MissingReading subject={label} failed={failed} detail={whyMissing(history, 'rsi14', timeframe)} variant="label" />
          : <>{formatInstrumentValue(readings.rsi14, PLAIN)}<small>on a scale of 0 to 100</small></>}
      </dd>
    </dl>
  )
}

/* ---- The averages, drawn from the last close ---- */

/** The price levels that are not one of the averages above them. `counts` is left out where a level is not made of closes alone. */
export const otherLevels = (unit: string) => [
  { key: 'volumeWeighted20', label: 'Volume-weighted', name: `Volume-weighted average, 20 ${unit}s`, about: `20 ${unit}s, the busiest count most`, counts: 20 },
  { key: 'hull9', label: 'Hull', name: `Hull average, 9 ${unit}s`, about: `9 ${unit}s, the latest count most` },
  { key: 'middle26', label: 'Middle of the range', name: `Middle of the range, 26 ${unit}s`, about: `Halfway from the 26-${unit} low to the high` },
] as const

/** What the longest of these names takes beside its point, from a generous width for a letter. */
const room = (names: readonly string[]) => (names.length ? `${(Math.max(...names.map((name) => name.length)) * 0.45 + 1.375).toFixed(2)}rem` : '0.5rem')

/**
 * The last close as one ring on a price scale and, off its stem, a line to every average: how far
 * it runs is the distance in price, and it stops at the average's name. The numbers stand beside
 * it, and a row draws its history. Marks are ink and accent, never green or red: a place is a fact.
 *
 * Narrow: each line takes the whole width, under its name and its numbers, and the stem falls
 * behind them.
 */
export function AveragesBoard({ history, readings, timeframe, currency, through, weekly, olderWeekly, failed, chosen, onChoose }: {
  history: TechnicalHistory
  readings: TechnicalReadings
  timeframe: TechnicalTimeframe
  /** Prices older than a year came by the week, so an older month is made of whole weeks. */
  olderWeekly: boolean
  /** The older prices did not load, which is not a short history. */
  failed: boolean
} & Prices & Choice) {
  const unit = UNIT[timeframe], { close, averages } = readings
  const rows = [
    ...averages.map(({ period, simple, exponential }) => ({ key: `average${period}`, name: `${period} ${unit}s`, points: [simple, exponential ?? null] })),
    ...otherLevels(unit).map(({ key, label }) => ({ key: key as string, name: label as string, points: [readings[key], null] })),
  ]
  const shown = [close, ...rows.flatMap((row) => row.points)].filter((value) => value !== null)
  const low = Math.min(...shown), high = Math.max(...shown), last = close ?? low
  const money = priceUnit(readings, currency)
  /** 0 to 1, from the lower end of the scale to its higher. */
  const place = (value: number) => (high === low ? 0.5 : Number(((value - low) / (high - low)).toFixed(4)))
  const at = (value: number) => ({ '--at': place(value) }) as CSSProperties
  const written = (value: number | null, subject: string, detail?: string) => (value === null ? <MissingReading subject={subject} failed={failed} detail={detail} /> : formatInstrumentValue(value, money))
  /** A name stands past the last point of its line, on the side the line runs to. */
  const higher = (value: number | null) => value === null || value >= last
  const sideNames = (side: boolean) => rows.filter(({ points }) => points[0] !== null && higher(points[0]) === side).map(({ name }) => name)
  const name = (key: string) => {
    const { name: label, points } = rows.find((row) => row.key === key)!
    const right = higher(points[0]), known = points.filter((value) => value !== null)
    return (
      <th scope="row" data-side={right ? 'higher' : 'lower'} style={at(right ? Math.max(last, ...known) : Math.min(last, ...known))}>
        {points[0] === null
          ? <span>{label}</span>
          : <button type="button" aria-pressed={chosen === key} onClick={() => onChoose(key)} data-technical-key={key} data-analytics-id="ticker_technical_history">{label}</button>}
      </th>
    )
  }
  /** One line each way: the one with nothing on its side has no length. */
  const line = (...marks: { look: string; value: number | null | undefined }[]) => {
    const known = marks.flatMap(({ look, value }) => (typeof value === 'number' ? [{ look, value }] : []))
    return (
      <td className={styles.strip} aria-hidden="true">
        <i data-mark="stem" />
        {known.length ? <i data-mark="lower" style={at(Math.min(last, ...known.map(({ value }) => value)))} /> : null}
        {known.length ? <i data-mark="higher" style={at(Math.max(last, ...known.map(({ value }) => value)))} /> : null}
        {known.map(({ look, value }) => <i key={look} data-mark={look} style={at(value)} />)}
      </td>
    )
  }
  const date = formatFullDay(through)
  return (
    <div className={styles.board} style={{ '--close': place(last), '--before': room(sideNames(false)), '--after': room(sideNames(true)), '--digits': Math.max(...shown.map((value) => formatInstrumentValue(value, money).length)) } as CSSProperties} data-technical-board="">
      <div className={styles.title}>
        <h3 id="readings-averages">Averages</h3>
        <p>Choose an average or a reading to see its history</p>
      </div>
      <table className={styles.table} aria-labelledby="readings-averages">
        <thead>
          <tr>
            <th scope="col">Average of</th>
            <th scope="col"><i data-mark="simple" aria-hidden="true" />Simple</th>
            <th scope="col"><i data-mark="exponential" aria-hidden="true" />Exponential</th>
            <th scope="col">Close vs simple</th>
            <td className={styles.head}>
              <p className={styles.close}>
                <span>Last close{date ? <>, {weekly ? 'week of ' : ''}<span data-technical-date="">{date}</span></> : null}</span>
                <strong>{written(close, 'Last close', TOO_SHORT)}</strong>
              </p>
              <p className={styles.axis} aria-hidden="true"><span>Lower price</span><i data-mark="stem" /><i data-mark="close" /><span>Higher price</span></p>
            </td>
          </tr>
        </thead>
        <tbody>
          {averages.map(({ period, simple, exponential }) => {
            const distance = distanceFromAverage(close, simple)
            const subject = `${period}-${unit}`
            return (
              <tr key={period}>
                {name(`average${period}`)}
                <td>{written(simple, `${subject} simple average`, TOO_SHORT)}</td>
                <td>{written(exponential ?? null, `${subject} exponential average`, exponential === undefined ? 'Needs more than a year of prices' : `Needs more ${unit}s of prices`)}</td>
                <td>{distance === null ? <MissingReading subject={`Close vs ${subject} average`} failed={failed} detail={TOO_SHORT} /> : formatSignedInstrumentValue(distance, { kind: 'percent' })}</td>
                {line({ look: 'simple', value: simple }, { look: 'exponential', value: exponential })}
              </tr>
            )
          })}
        </tbody>
        <tbody>
          <tr data-group="">
            <th scope="colgroup" colSpan={4}><i data-mark="other" aria-hidden="true" />Other price levels</th>
            {line()}
          </tr>
          {otherLevels(unit).map(({ key, label, about }) => (
            <tr key={key} data-level="">
              {name(key)}
              <td>{written(readings[key], label, whyMissing(history, key, timeframe))}</td>
              <td colSpan={2} className={styles.about}>{about}</td>
              {line({ look: 'other', value: readings[key] })}
            </tr>
          ))}
        </tbody>
      </table>
      <p className={styles.note}>
        {timeframe === '1D' ? 'Days are trading days. ' : ''}A simple average counts every {unit} the same. An exponential one counts recent {unit}s more.
        {timeframe === '1M' && olderWeekly ? ' Months older than a year are built from weekly prices.' : ''}
      </p>
    </div>
  )
}

/* ---- The readings, each on its scale ---- */

export type ReadingRow = {
  key: Exclude<keyof TechnicalReadings, 'averages' | 'close' | (ReturnType<typeof otherLevels>[number])['key']>
  label: string
  /** Over its history: "RSI, 14 days". */
  name: string
  about: string
  unit: InstrumentUnit
  now: number | null
  /** Why there is no value now, where the prices say it. */
  why?: string
  /** The ends of its track: its own scale, or the lowest and the highest of the history drawn. */
  low: number
  high: number
  /** Null with too few values to name one; `whole` where it takes the whole track, and says nothing drawn. */
  usual: { low: number; high: number; whole: boolean } | null
}

function rowsOf(history: TechnicalHistory, timeframe: TechnicalTimeframe, unit: InstrumentUnit, rows: readonly Pick<ReadingRow, 'key' | 'label' | 'name' | 'about'>[], scale?: readonly [number, number]): ReadingRow[] {
  const start = historyStart(history, timeframe)
  return rows.map((row) => {
    const drawn = history[row.key].slice(start), known = drawn.filter((value) => value !== null), range = usualRange(drawn)
    const [low, high] = scale ?? [Math.min(...known), Math.max(...known)]
    return { ...row, unit: row.key === 'cci20' ? PLAIN : unit, now: history[row.key].at(-1) ?? null, why: whyMissing(history, row.key, timeframe), low, high, usual: range && { ...range, whole: range.high - range.low >= 0.95 * (high - low) } }
  })
}

/** The readings on a scale of 0 to 100. */
export function scaledRows(history: TechnicalHistory, timeframe: TechnicalTimeframe): ReadingRow[] {
  const unit = UNIT[timeframe]
  return rowsOf(history, timeframe, PLAIN, [
    { key: 'rsi14', label: 'RSI', name: `RSI, 14 ${unit}s`, about: 'Recent gains against recent losses' },
    { key: 'stochastic14', label: 'Stochastic', name: `Stochastic, 14 ${unit}s`, about: `Where the close sits in its 14-${unit} range` },
    { key: 'stochasticRsi14', label: 'Stochastic RSI', name: `Stochastic RSI, 14 ${unit}s`, about: `Where RSI sits in its 14-${unit} range` },
    { key: 'adx14', label: 'Directional index', name: `Directional index (ADX), 14 ${unit}s`, about: 'ADX: how one-sided the moves are, either way' },
  ], [0, 100])
}

/** The readings with no scale of their own: a price difference, and the channel index in its own units. */
export function differenceRows(history: TechnicalHistory, timeframe: TechnicalTimeframe, money: InstrumentUnit): ReadingRow[] {
  const unit = UNIT[timeframe]
  return rowsOf(history, timeframe, money, [
    { key: 'change10', label: 'Price change', name: `Price change, 10 ${unit}s`, about: `Against the close 10 ${unit}s before` },
    { key: 'macd', label: 'MACD', name: `MACD, 12 and 26 ${unit}s`, about: `Exponential averages, 12 minus 26 ${unit}s` },
    { key: 'macdAverage9', label: 'Average of MACD', name: `Average of MACD, 9 ${unit}s`, about: `Its exponential average over 9 ${unit}s` },
    { key: 'cci20', label: 'Channel index', name: `Channel index (CCI), 20 ${unit}s`, about: `CCI: how far from its 20-${unit} average` },
  ])
}

export const readingValue = ({ low, high, unit }: ReadingRow, value: number) => (low === 0 && high === 100 ? formatInstrumentValue(value, unit) : formatSignedInstrumentValue(value, unit))

/** The days the usual ranges are read from: "past year", or "since Aug 2026" for a shorter history. */
export function pastOf(history: TechnicalHistory, timeframe: TechnicalTimeframe): string {
  const years = HISTORY_YEARS[timeframe], first = history.dates[historyStart(history, timeframe)], last = history.dates.at(-1)
  const short = first && last && Date.parse(last) - Date.parse(first) < (years - 0.125) * 365.25 * 86_400_000
  return short ? `since ${formatMonth(first)}` : years === 1 ? 'past year' : `past ${years} years`
}

/** The range a reading is usually in, unless it is almost its whole track and says nothing. */
export const rangeOf = ({ usual }: ReadingRow) => (usual && !usual.whole ? usual : null)

/** Where a value stands on its track, and the range it is usually in; both stay inside the track. */
function Track({ row }: { row: ReadingRow & { now: number } }) {
  const { low, high, now } = row, usual = rangeOf(row), at = (value: number) => `${high === low ? 50 : ((value - low) / (high - low)) * 100}%`
  return (
    <span className={styles.track}>
      <span aria-hidden="true">
        {usual ? <i style={{ '--from': at(usual.low), '--to': at(usual.high) } as CSSProperties} /> : null}
        <b style={{ '--at': at(now) } as CSSProperties} />
      </span>
      {usual ? <span className="sr-only">, usual range {readingValue(row, usual.low)} to {readingValue(row, usual.high)}</span> : null}
    </span>
  )
}

/** One card of readings. Each row is its name, its place on the scale and its value; a press draws its history. */
export function ReadingList({ label, rows, ends, usual, failed = false, chosen, onChoose }: {
  label: string
  rows: readonly ReadingRow[]
  /** The two ends of every track, written once under them. */
  ends: readonly [string, string]
  /** What the shaded range is, in the card that says it for every card. */
  usual?: string
  failed?: boolean
} & Choice) {
  return (
    <>
      <ul className={styles.readings} aria-label={label} data-technical-list="">
        {rows.map((row) => {
          const { key, now, about } = row
          return (
            <li key={key}>
              {now === null ? (
                <div className={styles.reading}><strong>{row.label}</strong><span className={styles.value}><MissingReading subject={row.label} failed={failed} detail={row.why} /></span><small>{about}</small></div>
              ) : (
                <button type="button" className={styles.reading} aria-pressed={chosen === key} onClick={() => onChoose(key)} data-technical-key={key} data-analytics-id="ticker_technical_history">
                  <strong>{row.label}</strong>
                  <span className={styles.value}>{readingValue(row, now)}</span>
                  <Track row={{ ...row, now }} />
                  <small>{about}</small>
                </button>
              )}
            </li>
          )
        })}
        {rows.some((row) => row.now !== null) ? <li className={styles.ends} aria-hidden="true"><span>{ends[0]}</span><span>{ends[1]}</span></li> : null}
      </ul>
      {usual ? <p className={styles.key}><i aria-hidden="true" />{usual}</p> : null}
    </>
  )
}
