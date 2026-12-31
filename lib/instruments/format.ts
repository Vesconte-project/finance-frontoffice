import { formatMoney, normalizeMoneyValue, withCurrency } from '../currency'
import { formatFullDay, formatHalf, formatMonth, formatQuarter, formatYearTick } from '../format-date'
import type { InstrumentChange, InstrumentDate, InstrumentUnit } from './view'

const MINUS = '\u2212'

function decimals(value: number, digits: number, most = digits): string {
  return value.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: Math.max(digits, most) })
}

/** The figure a reader sees, as a number: what is worked out from two written figures starts from these, so that the three add up. */
export function asWritten(value: number, digits: number): number {
  const size = Number(Math.abs(value).toLocaleString('en-US', { maximumFractionDigits: digits, useGrouping: false }))
  return value < 0 && size > 0 ? -size : size
}

/** $97123.45 as $97,123.45. The shared company formatter does not group. */
const grouped = (text: string) => text.replace(/\d+/, (whole) => (whole.length > 3 ? Number(whole).toLocaleString('en-US') : whole))

/** Four digits that count and no more than two decimals, with a thousands mark: 1.23B, 123.5B, 1,208T. */
function compact(value: number, currency: string): string {
  const normalized = normalizeMoneyValue(value, currency), size = normalized.value
  // The largest word is a trillion: past it the number itself grows.
  const shown = size < 1000 ? size : size / 1000 ** Math.min(4, Math.floor(Math.log10(size) / 3))
  const digits = size < 1000 || shown < 100 ? 2 : shown < 1000 ? 1 : 0
  return withCurrency(new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: digits, useGrouping: true }).format(size), normalized.currency)
}

/** Four decimals, or as many as a low rate needs for four digits that count: 0.02819. */
const rateDigits = (value: number) => (value > 0 ? Math.max(4, 3 - Math.floor(Math.log10(value))) : 4)

/** How many decimals a value has when only its first digits were sent: 26305.6 has one of six. */
const roomIn = (value: number, sent: number | undefined) => (sent && value > 0 ? Math.max(0, sent - 1 - Math.floor(Math.log10(value))) : Infinity)

/** The number without its sign. `short` is for an axis or the ends of a range. */
function magnitude(value: number, unit: InstrumentUnit, short: boolean): string {
  switch (unit.kind) {
    case 'money': {
      if (unit.cents) return `${decimals(value, unit.decimals ?? 2)}¢`
      if (short && value >= 10_000) return compact(value, unit.currency)
      const normalized = normalizeMoneyValue(value, unit.currency), room = roomIn(normalized.value, unit.sent)
      // An amount has all of its cents or none.
      if (unit.decimals === undefined) return room < 2 ? withCurrency(decimals(normalized.value, 0), normalized.currency) : grouped(formatMoney(value, unit.currency))
      return withCurrency(decimals(normalized.value, Math.min(unit.decimals, room)), normalized.currency)
    }
    case 'money-compact':
      return compact(value, unit.currency)
    case 'rate': {
      const digits = Math.min(value >= 50 ? 2 : rateDigits(value), roomIn(value, unit.sent))
      return `${decimals(value, digits)}${unit.currency && !short ? ` ${unit.currency}` : ''}`
    }
    case 'percent':
      return `${decimals(value, unit.decimals ?? 1, unit.most)}%`
    case 'points':
      return `${decimals(value, unit.decimals ?? 2, unit.most)}${short ? '' : ' pts'}`
    case 'index':
      return `${decimals(value, Math.min(unit.decimals ?? 1, roomIn(value, unit.sent)), unit.most)}${unit.after ?? ''}`
    case 'count':
      return short && value >= 10_000
        ? value.toLocaleString('en-US', { notation: 'compact', maximumFractionDigits: unit.decimals ?? 1 })
        : value.toLocaleString('en-US', { maximumFractionDigits: 0 })
  }
}

/** A value in its unit, with a real minus sign ahead of any currency symbol. */
export function formatInstrumentValue(value: number, unit: InstrumentUnit, short = false): string {
  const text = magnitude(Math.abs(value), unit, short)
  if (unit.kind === 'percent' && unit.part && value !== 0 && !/[1-9]/.test(text)) {
    const least = `${decimals(10 ** -(unit.decimals ?? 1), unit.decimals ?? 1)}%`
    return value > 0 ? `<${least}` : `>${MINUS}${least}`
  }
  if (unit.kind === 'points' && unit.about && !/[1-9]/.test(text)) return `about ${magnitude(0, { kind: 'points', decimals: 0 }, short)}`
  return value < 0 && /[1-9]/.test(text) ? `${MINUS}${text}` : text
}

/** A value published as a range: "3.25–3.50%". Rates keep two decimals. */
export function formatInstrumentRange(low: number, high: number, unit: InstrumentUnit): string {
  if (unit.kind === 'percent') return `${low < 0 ? MINUS : ''}${decimals(Math.abs(low), 2)}\u2013${decimals(Math.abs(high), 2)}%`
  return `${formatInstrumentValue(low, unit)} to ${formatInstrumentValue(high, unit)}`
}

/** A gridline's value: as many decimals as it needs to be true, no unit words. */
export function formatAxisValue(value: number, unit: InstrumentUnit): string {
  const sign = value < 0 ? MINUS : ''
  const size = Math.abs(value)
  const upTo = (min: number, max: number) => size.toLocaleString('en-US', { minimumFractionDigits: min, maximumFractionDigits: max })
  switch (unit.kind) {
    case 'rate': return `${sign}${size >= 100 ? upTo(0, 1) : upTo(2, rateDigits(size))}`
    // Under one, two decimals would name a line that is not there: 0.125% is not 0.13%.
    case 'percent': return `${sign}${upTo(0, size < 1 ? 3 : 2)}%`
    case 'points':
    case 'index': return `${sign}${upTo(0, 2)}`
    default: {
      const text = formatInstrumentValue(value, unit, true)
      // The decimals of a low price, down to the last one that counts.
      return unit.kind === 'money' && (unit.decimals || unit.cents) ? text.replace(/(\.\d*?)0+(?=\D*$)/, '$1').replace(/\.(?=\D*$)/, '') : text.replace(/\.00(?=\D*$)/, '')
    }
  }
}

/** A value with its sign always written. */
export function formatSignedInstrumentValue(value: number, unit: InstrumentUnit, short = false): string {
  const text = formatInstrumentValue(value, unit, short)
  return value > 0 && /[1-9]/.test(text) ? `+${text}` : text
}

/** "+4.2%" for a price, "+0.40 pts" for a rate or a yield, "+2.3" for a ratio. */
export function formatInstrumentChange(change: Pick<InstrumentChange, 'value' | 'unit' | 'decimals'>): string {
  // A day's move is often under 1%, where one decimal says too little. One that two would write as 1.00 is not under it.
  const small = decimals(Math.abs(change.value), 2)
  if (change.unit === 'percent' && Math.abs(change.value) < 1 && small !== '1.00') {
    const text = `${small}%`
    return /[1-9]/.test(text) ? `${change.value < 0 ? MINUS : '+'}${text}` : text
  }
  return formatSignedInstrumentValue(change.value, change.unit === 'percent' ? { kind: 'percent' } : { kind: change.unit === 'points' ? 'points' : 'index', decimals: change.decimals })
}

/** `Dec 18, 2026`, or the period of a figure of one: `Nov 2026`, `Q2 2026`, `H1 2026`, `2025`. */
export function formatInstrumentDate(date: InstrumentDate): string {
  const write = date.length === 4 ? formatYearTick : date.includes('Q') ? formatQuarter : date.includes('S') ? formatHalf : date.length === 7 ? formatMonth : formatFullDay
  return write(date) ?? date
}
/** The dates of a stretch without a value: "Oct 2025", "Apr 1990 to Dec 1990". */
export const gapName = ({ from, to }: { from: InstrumentDate; to: InstrumentDate }) => (from === to ? formatInstrumentDate(from) : `${formatInstrumentDate(from)} to ${formatInstrumentDate(to)}`)

/** "Slope, Inflation and Policy rate". */
export const listed = (names: readonly string[], last: 'and' | 'or' = 'and'): string => names.join(', ').replace(/, ([^,]+)$/, ` ${last} $1`)

/** The direction a change is coloured by, from the text the reader sees: nothing for a neutral one, or for one written as zero. */
export function changeTone(written: string, tone: 'price' | 'neutral' | undefined): 'up' | 'down' | undefined {
  return tone === 'price' && /[1-9]/.test(written) ? (written.startsWith(MINUS) ? 'down' : 'up') : undefined
}
