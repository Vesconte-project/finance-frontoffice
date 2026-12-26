import type { ColumnItem } from './charts-rows'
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

const POINTS = { kind: 'points' } as const
export const RECOUNTED = 'counted in another way'
const NOT_COMPLETE = 'Not complete'

export const newestOf = ({ years, year }: Owners): OwnersYear => years.find((one) => one.year === year)!
/** "€2.88T of listed shares at the end of 2025, provisional". */
export const ownersMeta = (owners: Owners) => `${formatInstrumentValue(owners.whole.value, owners.whole.unit)} of listed shares at the end of ${owners.year}${newestOf(owners).provisional ? ', provisional' : ''}`

/** The newest share of each holder, with its amount and how far the share moved over the range. */
export function ownerRows({ holders, whole }: Owners, { changes }: OwnersRange): RankedRow[] {
  const shades = partShades(holders.map(() => ({}))), [first] = changes
  return holders.map(({ key, amount, share }, at) => {
    const change = changes.find((one) => one.key === key), own = change && (change.from !== first.from || change.to !== first.to) ? `, ${change.from} to ${change.to}` : ''
    return { key, name: holderName(key), value: share, shade: shades[at], basis: `${formatInstrumentValue(amount, whole.unit)}${change ? ` · ${formatSignedInstrumentValue(change.value, POINTS)}${own}` : ''}` }
  })
}

const lastRecount = ({ years }: Owners, from: string) => years.filter(({ recounted, year }) => recounted && year > from).at(-1)
/** What the changes on the rows are of. A range that crosses a new way of counting has none, and says why. */
export function changeWords(owners: Owners, { from, changes }: OwnersRange): string {
  const [first] = changes, recount = lastRecount(owners, from)
  if (first) return `Changes are from the end of ${first.from} to the end of ${first.to}.`
  return recount ? `No change since the end of ${from}: ${RECOUNTED} since ${recount.year}.` : `No change is known since the end of ${from}.`
}

export const ownerColumns = ({ years }: Owners, { from }: OwnersRange): ColumnItem[] => years.filter(({ year }) => year >= from).map(({ year, provisional, recounted, shares }, at) => ({
  key: year, label: year, values: shares, missing: NOT_COMPLETE,
  ...(provisional ? { open: 'provisional' } : {}), ...(recounted && at > 0 ? { apart: RECOUNTED } : {}),
}))

const are = (years: readonly string[]) => (years.length > 1 ? 'are' : 'is')
/** What has to be known of the years drawn, and whose shares these are. */
export function ownersNote({ years, incomplete }: Owners, { from }: OwnersRange): string {
  const drawn = years.filter(({ year }) => year >= from), provisional = drawn.filter((one) => one.provisional).map(({ year }) => year), recounted = drawn.slice(1).filter((one) => one.recounted).map(({ year }) => year)
  const together = provisional.length === 1 && recounted.length === 1 && provisional[0] === recounted[0]
  return [
    ...(together ? [`${provisional[0]} is provisional and ${RECOUNTED}.`] : [
      ...(provisional.length ? [`${listed(provisional)} ${are(provisional)} provisional.`] : []),
      ...(recounted.length ? [`Shares are ${RECOUNTED} since ${listed(recounted)}.`] : []),
    ]),
    ...(incomplete.length ? [`The figures of ${listed(incomplete)} are not complete yet.`] : []),
    'Only listed companies count, and each share is with its direct holder.',
  ].join(' ')
}
