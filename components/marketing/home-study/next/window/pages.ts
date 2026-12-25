import type { PlaceId } from '../atlas/week'

/**
 * The company's page on this site as the window of its place shows it: /stocks/<symbol>, a narrow page scrolled to its
 * yearly sales. The pictures are of the page itself, public/home-study/next-window-<file>[-phone]-<theme>.webp. The
 * amount in them is the last of ../atlas/accounts.ts, so a new report needs both made again.
 *
 * `ends`: where the amount's last letter ends, in the page's own pixels. A line that comes from the right stops there.
 * `short`: beside this drawing there is room for the amount and not for the bars under it.
 */
export type CompanyPage = { file: string; symbol: string; alt: string; ends: number; short?: boolean }

export const PAGES: Record<PlaceId, CompanyPage> = {
  'apple-park': { file: 'aapl', symbol: 'AAPL', ends: 157.4, short: true, alt: 'Apple’s page on Vesconte: revenue, $478.83 billion reported for fiscal 2026.' },
  'tehachapi-loop': { file: 'up', symbol: 'UNP', ends: 140.9, alt: 'Union Pacific’s page on Vesconte: revenue, $24.51 billion reported for fiscal 2025.' },
  'bagdad-mine': { file: 'fcx', symbol: 'FCX', ends: 140.9, alt: 'Freeport-McMoRan’s page on Vesconte: revenue, $25.92 billion reported for fiscal 2025.' },
  'swatch-roof': { file: 'uhr', symbol: 'UHR.SW', ends: 167.1, alt: 'The Swatch Group’s page on Vesconte: revenue, 6.28 billion Swiss francs reported for fiscal 2025.' },
  'rotterdam-refinery': { file: 'bp', symbol: 'BP', ends: 157.4, alt: 'BP’s page on Vesconte: revenue, $189.34 billion reported for fiscal 2025.' },
}
