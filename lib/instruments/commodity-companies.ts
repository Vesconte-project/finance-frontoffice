import { formatInstrumentDate, listed } from './format'
import type { IndicatorSources } from './indicator'
import type { InstrumentDate } from './view'

/**
 * The companies of a commodity's industry, and every word about them. The industry is the one their profiles name: it does not say
 * that a company sells the commodity, nor that it lives from it alone. They are those followed today, and no figure is an average of them.
 */

/** Why a month does not count. `other`: a reason without words here. */
export type LeftOut = 'contract' | 'days' | 'below_zero' | 'other'
export type MonthLeftOut = { month: InstrumentDate; why: LeftOut }

/** One company in the months when the commodity rose, and in those when it fell. */
export type CompanyMoved = {
  key: string
  name: string
  /** Null for one without a page. */
  href: string | null
  /** Points above or below world shares in its median month. Null for both, or for neither. */
  rose: number | null
  fell: number | null
  /** In how many months of each kind it was there: of those of the commodity, or fewer. */
  roseMonths: number
  fellMonths: number
  /** Its first month, for one that came later than the others. */
  since: InstrumentDate | null
  /** Why it has no figures, 1–3 words. */
  missing: string | null
}
type Followed = { /** How many are followed today. */ followed: number; /** The most that are read, the largest. */ largest: number }
export type CompaniesMoved = Followed & {
  /** As their profiles name it: "Gold". */
  industry: string
  /** A month counts when the price rose, or fell, this many percent or more. */
  move: number
  from: InstrumentDate
  to: InstrumentDate
  /** How many months it rose in, and fell in. */
  rose: number
  fell: number
  leftOut: readonly MonthLeftOut[]
  /** The fund that stands for world shares. */
  world: string
  /** The largest company first; those without figures last. */
  rows: readonly CompanyMoved[]
  sources: IndicatorSources
}

export const counted = (months: number) => `${months} month${months === 1 ? '' : 's'}`
/** "crude oil", and "US wheat" as it is. */
export const inSentence = (name: string) => (/^[A-Z][a-z]/.test(name) ? name[0].toLowerCase() + name.slice(1) : name)

/** Which companies: "The 30 largest companies we follow today under “Gold”". Many more are followed, so the industry is in the same sentence. `shown` when fewer are drawn; `closest` when they are the closest. */
export function whoWords({ followed, largest, industry }: Followed & { industry: string }, shown = Math.min(followed, largest), closest = false): string {
  const read = Math.min(followed, largest), all = `${read}${followed > largest ? ' largest' : ''} companies we follow today under “${industry}”`
  return shown >= read ? `The ${all}` : closest ? `The ${shown} closest of the ${all}` : `${shown} of the ${all}`
}
export const mayBeOther = (name: string) => `${name} may not be most of what each sells.`

const LEFT_OUT: Readonly<Record<LeftOut, string>> = {
  contract: 'perhaps a change of contract', days: 'days missing', below_zero: 'price of zero or less', other: 'another reason',
}
/** Which months do not count, and why: a reader looks for a month they remember. Null when all do. */
export function leftOutWords(months: readonly MonthLeftOut[]): string | null {
  const reasons = [...new Set(months.map(({ why }) => why))]
  if (!reasons.length) return null
  return `Not counted: ${reasons.map((why) => `${listed(months.filter((one) => one.why === why).map(({ month }) => formatInstrumentDate(month)))} (${LEFT_OUT[why]})`).join(', ')}.`
}
