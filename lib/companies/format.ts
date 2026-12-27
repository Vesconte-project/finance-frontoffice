/**
 * One way to write a figure, the same in rows, cards and scales: an exact zero is "0%"; a value
 * that would round to zero gets two decimals; from 100 up there are no decimals and from 1,000
 * up a comma; money goes from M to B to T.
 */
import { dividendText } from '../dividend'
import type { FigureKey, FigureUnit } from './contract'

type Shape = { unit: FigureUnit; decimals: number; signed?: boolean }

const SHAPES: Record<FigureKey, Shape> = {
  dividendYield: { unit: 'fraction', decimals: 1 },
  earningsGrowth: { unit: 'fraction', decimals: 1, signed: true },
  marketCap: { unit: 'usd', decimals: 1 },
  netMargin: { unit: 'fraction', decimals: 1 },
  payoutRatio: { unit: 'fraction', decimals: 0 },
  priceToEarnings: { unit: 'multiple', decimals: 1 },
  priceToSales: { unit: 'multiple', decimals: 1 },
  revenueGrowth: { unit: 'fraction', decimals: 1, signed: true },
}

const SMALLEST = 0.005

/** A half goes up as the number is written: the computer holds a little less than 0.95, and 0.95 still reads "1.0". */
const rounded = (size: number, decimals: number) => Math.round(Number((size * 10 ** decimals).toPrecision(12))) / 10 ** decimals

function digits(size: number, decimals: number): string {
  if (size === 0) return '0'
  const near = rounded(size, decimals)
  if (near === 0) return size < SMALLEST ? '0.01' : size.toFixed(size < 0.05 || decimals ? 2 : 1)
  return near >= 100 ? rounded(size, 0).toLocaleString('en-US') : near.toFixed(decimals)
}

/** The number to write, its unit, and the decimals that unit takes. Money moves up a unit where it would round to 1,000. */
function sized(size: number, { unit, decimals }: Shape): { size: number; decimals: number; before: string; after: string } {
  if (unit === 'multiple') return { size, decimals, before: '', after: '' }
  if (unit === 'fraction') return { size: size * 100, decimals, before: '', after: '%' }
  if (size >= 999.5e9) return { size: size / 1e12, decimals, before: '$', after: 'T' }
  if (size >= 999.5e6) return { size: size / 1e9, decimals, before: '$', after: 'B' }
  return { size: size / 1e6, decimals: 0, before: '$', after: 'M' }
}

export function writeFigure(key: FigureKey, value: number): string {
  const shape = SHAPES[key]
  const { size, decimals, before, after } = sized(Math.abs(value), shape)
  const sign = value < 0 ? '−' : shape.signed && value > 0 ? '+' : ''
  const tiny = size > 0 && size < SMALLEST ? (value < 0 ? '>' : '<') : ''
  return `${tiny}${sign}${before}${digits(size, decimals)}${after}`
}

/** A company's own figure: as `writeFigure` prints it, and a dividend of exactly zero in words. A middle value or a scale has numbers only. */
export function writeOwn(key: FigureKey, value: number): string {
  return key === 'dividendYield' ? dividendText(value, (paid) => writeFigure(key, paid)) : writeFigure(key, value)
}

/** On a scale: no plus sign, and only the decimals the round number needs. */
export function writeTick(key: FigureKey, value: number): string {
  const { size, before, after } = sized(Math.abs(value), SHAPES[key])
  return `${value < 0 ? '−' : ''}${before}${size.toLocaleString('en-US', { maximumFractionDigits: 2 })}${after}`
}

/** A share is whole when it is whole ("50%") and has one decimal otherwise ("33.3%"). */
export function writeShare(share: number): string {
  const whole = Math.round(share)
  return `${Math.abs(share - whole) < 1e-9 ? whole : share.toFixed(1)}%`
}

/** A change of a price in whole percent, always with its sign: "+12%", "−3%", "0%". */
export const writeChange = (percent: number) => `${percent > 0 ? '+' : percent < 0 ? '−' : ''}${Math.abs(percent)}%`
