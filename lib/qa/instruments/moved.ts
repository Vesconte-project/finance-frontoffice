import type { DotRow } from '../../instruments/charts-rows'
import type { SharesWhenMoved } from '../../instruments/currency'
import type { SeriesPoint } from '../../instruments/view'
import { seedOf } from './companies'
import { LAST_DAY, seeded } from './seed'
import { average, monthEnds, round } from './sums'

/**
 * How the shares of each company did when something they earn or pay in moved: a currency or a
 * commodity. A month counts when it moved by at least `least` percent either way. Share changes
 * are less the world's shares, so that a good month for all of them is not read as its effect.
 * The widest difference comes first, so the first rows hold both those it helps and those it hurts.
 */

export type Moved = SharesWhenMoved
/** Ten years of whole months. */
const MONTHS = 120

export function sharesWhenMoved(name: string, driver: readonly SeriesPoint[], least: number, companies: readonly { code: string; name: string; /** Percent for each percent of the driver. */ follows: number }[]): Moved {
  const ends = monthEnds(driver).filter((point) => point.date < LAST_DAY.slice(0, 7) && point.value > 0).slice(-MONTHS - 1)
  const months = ends.slice(1).map((point, index) => (point.value / ends[index].value - 1) * 100)
  const up = months.filter((change) => change >= least).length, down = months.filter((change) => change <= -least).length
  const rows = companies.map(({ code, name, follows }) => {
    const random = seeded(seedOf(code) + 7)
    const own = months.map((change) => change * follows + (random() - 0.5) * 5)
    const over = (side: 1 | -1) => round(average(own.filter((_, index) => months[index] * side >= least)), 1)
    return { code, name, up: over(1), down: over(-1) }
  }).sort((a, b) => Math.abs(b.up - b.down) - Math.abs(a.up - a.down))
  return {
    up, down, from: ends[1].date,
    rows: rows.map(({ code, name: company, up: rose, down: fell }): DotRow => ({
      key: code, label: company, href: `/stocks/${code}`,
      marks: [{ key: 'down', label: `${name} fell`, value: fell, look: 'ring' }, { key: 'up', label: `${name} rose`, value: rose, look: 'measureDot' }],
    })),
  }
}
