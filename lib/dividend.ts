/** What a dividend rate or yield of exactly zero says, of a company or a fund. */
export const NO_DIVIDEND = 'No dividend in the last year'

/**
 * Whether a row names the dividend of the last year, by its key or its label. The "trailing annual"
 * rows of the source are others: they come as the source sent them, and a zero there proves nothing.
 */
export const isYearsDividend = (name: string) => /^dividend[ _](rate|yield)$/i.test(name.trim())

const STEPS = [0.0001, 0.001, 0.01, 0.1, 1]

/**
 * A dividend rate or yield as `write` prints it. An exact zero is words. One that `write` would print
 * as zero is less than the smallest step that `write` can print: "<0.01%".
 */
export function dividendText<Text extends string | null>(value: number, write: (value: number) => Text): Text | string {
  if (value === 0) return NO_DIVIDEND
  const [written, zero] = [write(value), write(0)]
  if (written === null || written !== zero) return written
  const least = STEPS.map(write).find((step) => step !== zero)
  return least ? `<${least}` : written
}
