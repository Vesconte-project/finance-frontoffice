import type { ColumnItem } from './charts-rows'
import { RECOUNTED, sinceWords } from './recounted'
import { formatInstrumentValue, formatSignedInstrumentValue, listed } from './format'
import type { IndicatorSources } from './indicator'
import type { InstrumentUnit, RankedRow } from './view'
import { partShades } from './parts'

/**
 * Who holds the listed shares of a country's companies, by year, and every word about it. The backend works out every
 * share and every change: nothing here adds, divides or subtracts. The parts of a year can come to 99 or 101.
 */

export type OwnersYear = {
  year: string
  provisional: boolean
  /** The first year of a new way of counting: what is before it cannot be compared with it. */
  recounted: boolean
  /** In the order of the holders. Null where the year does not count. */
  shares: readonly (number | null)[]
}
export type OwnersChange = { key: string; value: number; from: string; to: string }
export type OwnersRange = { key: string; from: string; /** None where the way of counting changed within it. */ changes: readonly OwnersChange[] }
export type Owners = {
  /** All the listed shares. */
  whole: { value: number; unit: InstrumentUnit }
  /** The newest year that adds up. */
  year: string
  /** The largest first. */
  holders: readonly { key: string; amount: number; share: number }[]
  /** Oldest first, one for each year, with those that do not count. */
  years: readonly OwnersYear[]
  /** Years after `year` with some figure and not all. */
  incomplete: readonly string[]
  ranges: readonly OwnersRange[]
  sources: IndicatorSources
}

const NAMES: Readonly<Record<string, string>> = {
  abroad: 'Holders abroad',
  companies: 'Other companies',
  financial: 'Banks, insurers and funds',
  households: 'Families and non-profits',
  state: 'The state',
}
/** One that has no name here is called by its own short word: "pension-funds" is "Pension funds". */
export const holderName = (key: string): string => {
  if (Object.hasOwn(NAMES, key)) return NAMES[key]
  const text = key.replace(/[-_]+/g, ' ').trim()
  return text.charAt(0).toUpperCase() + text.slice(1)
}

const POINTS = { kind: 'points', decimals: 1 } as const
const NOT_COMPLETE = 'Not complete'

export const newestOf = ({ years, year }: Owners): OwnersYear => years.find((one) => one.year === year)!
/** "€2.88T of listed shares at the end of 2025, provisional". */
export const ownersMeta = (owners: Owners) => `${formatInstrumentValue(owners.whole.value, owners.whole.unit)} of listed shares at the end of ${owners.year}${newestOf(owners).provisional ? ', provisional' : ''}`

/** The ranges that were sent; without any, all the years there are, which then have no change. */
export const ownerRanges = ({ ranges, years }: Owners): readonly OwnersRange[] => (ranges.length ? ranges : [{ key: 'All', from: years[0].year, changes: [] }])

/** The newest share of each holder, with its amount and how far the share moved over the range. The move can end before the year of the share, so it always says its own two. */
export function ownerRows({ holders, whole }: Owners, { changes }: OwnersRange): RankedRow[] {
  const shades = partShades(holders.map(() => ({})))
  return holders.map(({ key, amount, share }, at) => {
    const change = changes.find((one) => one.key === key)
    return { key, name: holderName(key), value: share, shade: shades[at], basis: `${formatInstrumentValue(amount, whole.unit)}${change ? ` · ${formatSignedInstrumentValue(change.value, POINTS)}, ${change.from} to ${change.to}` : ''}` }
  })
}

/** Why no row has a change, or null where they have one. A new way of counting ends what can be compared; a provisional year neither begins nor ends a change. */
export function changeWords({ years }: Owners, { from, changes }: OwnersRange): string | null {
  if (changes.length) return null
  const recount = years.find(({ recounted, year }) => recounted && year > from), known = years.filter(({ year, shares }) => year >= from && shares.some((share) => share !== null)), settled = known.filter(({ provisional }) => !provisional)
  if (recount) return `No change since the end of ${from}: ${RECOUNTED} ${sinceWords([recount.year])}.`
  if (known.length === 1) return `No change yet: ${known[0].year} is the only year with figures.`
  if (settled.length < 2) return `No change yet: ${settled.length ? `only ${settled[0].year} is not` : 'every year is'} provisional.`
  return `No change is known since the end of ${from}.`
}

export const ownerColumns = ({ years }: Owners, { from }: OwnersRange): ColumnItem[] => years.filter(({ year }) => year >= from).map(({ year, provisional, recounted, shares }, at) => ({
  key: year, label: year, values: shares, missing: NOT_COMPLETE,
  ...(provisional ? { open: 'provisional' } : {}), ...(recounted && at > 0 ? { apart: RECOUNTED } : {}),
}))

/** Three years or more in a row are written as one stretch: "2015 to 2025". */
const stretches = (years: readonly string[]): string[] => years
  .reduce<string[][]>((runs, year) => { const last = runs.at(-1); if (last && Number(last.at(-1)) + 1 === Number(year)) last.push(year); else runs.push([year]); return runs }, [])
  .flatMap((run) => (run.length > 2 ? [`${run[0]} to ${run.at(-1)}`] : run))
const are = (years: readonly string[]) => (years.length > 1 ? 'are' : 'is')
/** What has to be known of the years drawn, and whose shares these are. */
export function ownersNote({ years, incomplete }: Owners, { from }: OwnersRange): string {
  const drawn = years.filter(({ year }) => year >= from), provisional = drawn.filter((one) => one.provisional).map(({ year }) => year), recounted = drawn.slice(1).filter((one) => one.recounted).map(({ year }) => year)
  const together = provisional.length === 1 && recounted.length === 1 && provisional[0] === recounted[0]
  return [
    ...(together ? [`${provisional[0]} is provisional and ${RECOUNTED}.`] : [
      ...(provisional.length ? [`${listed(stretches(provisional))} ${are(provisional)} provisional.`] : []),
      ...(recounted.length ? [`Shares are ${RECOUNTED} ${sinceWords(recounted)}.`] : []),
    ]),
    ...(incomplete.length ? [`The figures of ${listed(incomplete)} are not complete yet.`] : []),
    'Only listed companies count, and each share is with its direct holder.',
  ].join(' ')
}
