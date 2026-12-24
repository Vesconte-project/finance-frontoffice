import Apple from '../../one/apple/Apple'
import { billions, BP as BP_SALES, FREEPORT, SWATCH, UNION_PACIFIC } from './accounts'
import styles from './Atlas.module.css'
import Drawn, { type SheetProps } from './Drawn'
import Open from './Open'
import { BP, FCX, UHR, UP, type Plan } from './plans'
import { Benches, Pipes, Ribs, Shades, Track } from './strokes'
import type { PlaceId } from './week'

const OSM = 'https://www.openstreetmap.org/copyright'
const osm = <a href={OSM}>©&nbsp;OpenStreetMap</a>
/** The reports the last numbers come from, at the page. */
const REPORTS = {
  up: 'https://www.sec.gov/Archives/edgar/data/100885/000010088526000037/unp-20251231.htm',
  // The page numbered 127 is the 129th of the file.
  fcx: 'https://s22.q4cdn.com/529358580/files/doc_financials/10-K/10_k2025.pdf#page=129',
  uhr: 'https://www.swatchgroup.com/sites/default/files/media-files/swatchgroup_annual_report_en_2025.pdf#page=39',
  bp: 'https://www.sec.gov/Archives/edgar/data/313807/000031380726000006/bp-20251231.htm',
}

const sales = (account: readonly (readonly [number, number])[], write: (millions: number, first: boolean) => string) => {
  const by = new Map(account)
  return (year: number, first: boolean) => write(by.get(year)!, first)
}
const lastOf = (account: readonly (readonly [number, number])[]) => account[account.length - 1]
const passed = (pace: number) => ({ at = 0 }: Plan['years'][number]) => at * pace
/**
 * The edge of the drawn side as an easing: where the line is, for every moment of its way. `ahead`: how far before the
 * line it goes, a part of the plan it takes `by` units of the way to gain, so that the years stand on plain ground.
 */
const following = (trail: number[][], long: number, ahead: number, by: number) =>
  `linear(${trail.map(([at, part]) => `${Math.min(1, part + ahead * Math.min(1, at / by)).toFixed(3)} ${((100 * at) / long).toFixed(1)}%`).join(', ')}, 1)`

/** The four companies close their books on the same day. */
const YEAR = <>’s sales, <span>year to December 31, 2025</span></>

/** The column's right edge, in the plan's units. */
const EDGE = 676

function tehachapi(): SheetProps {
  const [last, millions] = lastOf(UNION_PACIFIC)
  const cut = (plan: (typeof UP)['desk'], pace: number) => ({
    plan,
    passed: passed(pace),
    comes: { from: 'round' as const, at: plan.loop[0] * pace, lasts: (plan.exitAt - plan.loop[0]) * pace },
    strokes: <Track plan={plan} pace={pace} />,
    leaves: { x: plan.exit[0], y: plan.level ?? plan.exit[1], at: plan.exitAt * pace, level: plan.level ? (EDGE - plan.exit[0]) * pace : undefined },
  })
  return {
    id: 'up',
    title: 'Union Pacific’s sales, round the Tehachapi Loop',
    symbol: 'UNP',
    company: 'Union Pacific',
    what: YEAR,
    great: `$${billions(millions, 2)}B`,
    last,
    amount: sales(UNION_PACIFIC, (value) => `$${billions(value, 1)}B`),
    number: { side: 'above', away: 10 },
    relief: 'A laser survey of the Tehachapi Loop from straight above. A railway climbs round a hill and passes over its own tunnel.',
    drawing: 'The ground on the other side of the railway, drawn in contour lines.',
    desk: cut(UP.desk, 0.45),
    narrow: cut(UP.narrow, 1.3),
    credit: <>The Tehachapi Loop, California, from a laser survey, July 2022. Data: U.S. Geological Survey, {osm}. Union&nbsp;Pacific’s line, shared with BNSF. Sales: Forms&nbsp;10-K, 2008 to 2025. Report: <a href={REPORTS.up}>page&nbsp;46</a>, filed February 6, 2026.</>,
    short: <>The Tehachapi Loop, from a laser survey, July 2022. Data: USGS, {osm}. Union&nbsp;Pacific’s line, shared with BNSF. Sales: Forms&nbsp;10-K, <a href={REPORTS.up}>the last</a> filed February 6, 2026.</>,
  }
}

function bagdad(): SheetProps {
  const [last, millions] = lastOf(FREEPORT)
  const cut = (plan: (typeof FCX)['desk'], pace: number, bench: number, level: number) => ({
    plan,
    // The year stands in its bench, after the first of its two strokes.
    passed: ({ at = 0, long }: Plan['years'][number]) => at * pace + (long as number[])[0] * bench,
    comes: { from: 'top' as const, at: 0, lasts: (plan.level * pace) },
    strokes: <Benches plan={plan} pace={pace} bench={bench} />,
    leaves: { x: plan.cut, y: plan.level, at: plan.level * pace, level },
  })
  return {
    id: 'fcx',
    title: 'Freeport-McMoRan’s sales, down the Bagdad mine',
    symbol: 'FCX',
    company: 'Freeport-McMoRan',
    what: YEAR,
    two: true,
    great: `$${billions(millions, 2)}B`,
    last,
    amount: sales(FREEPORT, (value) => `$${billions(value, 1)}B`),
    number: { side: 'above', away: 23 },
    relief: 'A laser survey of the Bagdad copper mine from straight above: an open pit, cut down in benches.',
    drawing: 'A quarter of the same pit, drawn in lines: one bench for each year.',
    desk: cut(FCX.desk, 1.6, 0.45, 310),
    narrow: cut(FCX.narrow, 3.6, 1, 260),
    credit: <>The Bagdad mine, Arizona, measured from the air by laser, autumn 2021. Data: U.S. Geological Survey. Sales: annual reports, 2010 to 2025, as first reported. Report: <a href={REPORTS.fcx}>Form&nbsp;10-K, page&nbsp;127</a>, filed February 13, 2026.</>,
    short: <>The Bagdad mine, Arizona. U.S. Geological Survey laser data, autumn 2021. Sales: <a href={REPORTS.fcx}>Forms&nbsp;10-K</a>, 2017 to 2025.</>,
  }
}

function swatch(): SheetProps {
  const [last, millions] = lastOf(SWATCH)
  const cut = (plan: (typeof UHR)['desk'], pace: number, from: 'left' | 'top', level: number, ahead: number) => ({
    plan,
    passed: passed(pace),
    comes: { from, at: 0, lasts: plan.long * pace + level, ease: following(plan.trail, plan.long + level / pace, ahead, plan.long) },
    strokes: <Ribs plan={plan} pace={pace} />,
    leaves: { x: plan.corner[0], y: plan.level, at: plan.long * pace, level },
  })
  return {
    id: 'uhr',
    title: 'The Swatch Group’s sales, along the Swatch roof',
    symbol: 'UHR.SW',
    company: 'The Swatch Group',
    what: YEAR,
    great: `${billions(millions, 2)}B CHF`,
    last,
    amount: sales(SWATCH, (value, first) => `${billions(value, 2)}B${first ? ' CHF' : ''}`),
    number: { side: 'below', away: 1 },
    relief: 'A laser survey of the head office of Swatch from straight above. A long bent roof of small scales, among trees and houses.',
    drawing: 'The other half of the same roof, drawn in lines. Every joint of its frame, with the river and the streets.',
    desk: cut(UHR.desk, 0.85, 'left', 260, 0.04),
    narrow: cut(UHR.narrow, 1.25, 'top', 60, 0.22),
    credit: <>Head office of Swatch in Biel, Switzerland, drawn from a laser survey of March 2023. Data: swisstopo, <a href={OSM}>©&nbsp;OpenStreetMap contributors</a>. Sales: group reports, 2008 to 2025. Report: <a href={REPORTS.uhr}>Annual Report 2025, page&nbsp;39</a>, March 18, 2026.</>,
    short: <>Head office of Swatch in Biel, Switzerland, drawn from a laser survey of March 2023. Data: swisstopo, <a href={OSM}>©&nbsp;OpenStreetMap contributors</a>. Sales: group reports, 2012 to 2025. Report: <a href={REPORTS.uhr}>Annual Report 2025, page&nbsp;39</a>, March 18, 2026.</>,
  }
}

function rotterdam(): SheetProps {
  const [last, millions] = lastOf(BP_SALES)
  const cut = (plan: (typeof BP)['desk'], pace: number, from: [number, number], comes: 'left' | 'top', ahead: number, level?: number) => {
    const long = plan.reach[plan.reach.length - 1]
    const end = plan.chain[plan.chain.length - 1]
    const rest = level ?? 60
    return {
      plan,
      passed: ({ year }: Plan['years'][number]) => plan.reach[year - BP_SALES[0][0]] * pace,
      comes: { from: comes, at: 0, lasts: long * pace + rest, ease: following(plan.trail, long + rest / pace, ahead, plan.reach[0]) },
      strokes: <Pipes plan={plan} pace={pace} from={from} />,
      over: <Shades plan={plan} pace={pace} />,
      leaves: { x: level ? end[0] + plan.r : end[0], y: level ? end[1] : end[1] + plan.r, at: (long + plan.r) * pace, level },
    }
  }
  return {
    id: 'bp',
    title: 'BP’s sales, from tank to tank at Rotterdam',
    symbol: 'BP',
    company: 'BP',
    what: YEAR,
    great: `$${billions(millions, 2)}B`,
    last,
    amount: sales(BP_SALES, (value) => `$${billions(value, 0)}B`),
    number: { side: 'above', away: 18 },
    relief: 'A laser survey of BP’s refinery at Rotterdam from straight above. Eight round tanks behind their dikes, a jetty and the harbour.',
    drawing: 'The land beyond the tanks, drawn in lines: dikes, lanes, tanks and houses.',
    desk: cut(BP.desk, 0.6, [-960, BP.desk.chain[0][1]], 'left', 0.075, 200),
    narrow: cut(BP.narrow, 1.3, [BP.narrow.chain[0][0], 0], 'top', 0.2),
    credit: <>BP’s refinery at Rotterdam, drawn from a laser survey of February 2023. Data: AHN, Kadaster. Sales: <a href={REPORTS.bp}>annual reports</a>; 2019 and 2020 as restated in 2022.</>,
    short: <>BP’s refinery at Rotterdam, drawn from a laser survey, February 2023. Data: AHN, Kadaster. Sales: <a href={REPORTS.bp}>annual reports</a>; 2019 and 2020 as restated.</>,
  }
}

const DRAWN = { 'tehachapi-loop': tehachapi, 'bagdad-mine': bagdad, 'swatch-roof': swatch, 'rotterdam-refinery': rotterdam }

/** The sheet of one place. Apple's is the first page's own. */
export default function Sheet({ place }: { place: PlaceId }) {
  return (
    <Open key={place} place={place} className={styles.sheet}>
      {place === 'apple-park' ? <Apple linked /> : <Drawn {...DRAWN[place]()} />}
    </Open>
  )
}
