import type { PlaceId } from '../atlas/week'

/**
 * What the sheet and the row under it need to know of a picture, in the page's own pixels. `ends`: where the words end
 * that a line coming from the right stops at. `amount`: where the amount's last letter ends. `bar`: the last year's bar,
 * from where to where, and its top.
 */
export type Marks = { ends: number; amount: number; bar: readonly [number, number, number] }

/**
 * The company's page on this site as the window of its place shows it: /stocks/<symbol>, a narrow page scrolled to its
 * yearly sales. The pictures are of the page itself, public/home-study/next-window-<file>[-middle|-phone]-<theme>.webp:
 * 264 pixels wide, and 420 in the middle one, where what the amount is stands beside it. The amount in them is the last
 * of ../atlas/accounts.ts, so a new report needs them made again. `spread`: how far to the left and to the right of its
 * middle the place and its years reach on the wide sheet, in the plan's units, which the window beside them keeps clear of.
 */
export type CompanyPage = { file: string; symbol: string; alt: string; spread: readonly [number, number]; narrow: Marks; middle: Marks }

export const PAGES: Record<PlaceId, CompanyPage> = {
  'apple-park': {
    file: 'aapl', symbol: 'AAPL', alt: 'Apple’s page on Vesconte: revenue, $478.83 billion reported for fiscal 2026.',
    spread: [434, 415],
    narrow: { ends: 157.7, amount: 157.7, bar: [221.7, 229.4, 243.1] }, middle: { ends: 294, amount: 163.7, bar: [364.7, 378.3, 219] },
  },
  'tehachapi-loop': {
    file: 'up', symbol: 'UNP', alt: 'Union Pacific’s page on Vesconte: revenue, $24.51 billion reported for fiscal 2025.',
    spread: [527, 336],
    narrow: { ends: 141.1, amount: 141.1, bar: [221.1, 229.1, 244.3] }, middle: { ends: 277.3, amount: 147, bar: [363.7, 378, 220.3] },
  },
  'bagdad-mine': {
    file: 'fcx', symbol: 'FCX', alt: 'Freeport-McMoRan’s page on Vesconte: revenue, $25.92 billion reported for fiscal 2025.',
    spread: [612, 346],
    narrow: { ends: 141.1, amount: 141.1, bar: [219.7, 229.1, 243.1] }, middle: { ends: 277.3, amount: 147, bar: [361.7, 377.7, 219] },
  },
  'swatch-roof': {
    file: 'uhr', symbol: 'UHR.SW', alt: 'The Swatch Group’s page on Vesconte: revenue, 6.28 billion Swiss francs reported for fiscal 2025.',
    spread: [644, 262],
    narrow: { ends: 167.1, amount: 167.1, bar: [221.7, 229.4, 263.1] }, middle: { ends: 303, amount: 173.3, bar: [364.7, 378.3, 239.3] },
  },
  'rotterdam-refinery': {
    file: 'bp', symbol: 'BP', alt: 'BP’s page on Vesconte: revenue, $189.34 billion reported for fiscal 2025.',
    spread: [660, 339],
    narrow: { ends: 157.7, amount: 157.7, bar: [206.9, 226.9, 258.6] }, middle: { ends: 294, amount: 163.7, bar: [339, 374, 234.7] },
  },
}
