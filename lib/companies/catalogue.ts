/**
 * One answer of the backend, with what the page works out from it once: the sorted values of each
 * figure, their clouds, and the order for a choice.
 */
import type { Choice } from './choice'
import { rulesOf } from './choice'
import { cloudsOf } from './cloud'
import { valueOf, type Company, type CompanyFigures, type FigureKey } from './contract'
import { writeFigure } from './format'
import { middleOf, orderCompanies, spreadsOf, type Order } from './order'

export type Catalogue = ReturnType<typeof catalogueOf>

export function catalogueOf({ figures, companies, asOf }: CompanyFigures) {
  const keys = figures.map((figure) => figure.key)
  const values = Object.fromEntries(keys.map((key) => [key, companies.map((company) => valueOf(company, key))]))
  const spreads = spreadsOf(companies, keys)
  const places = new Map(companies.map((company, index) => [company.symbol, index]))
  const longest = new Map<FigureKey, number>()
  let last: { id: string; order: Order } | null = null

  return {
    figures,
    companies,
    keys,
    spreads,
    /** The value with as many companies above it as below, or null when no company has the figure. */
    middle: (key: FigureKey) => (spreads[key]?.length ? middleOf(spreads[key]) : null),
    asOf,
    /** One figure of every company, in the order of the list. */
    valuesOf: (key: FigureKey): readonly (number | null)[] => values[key] ?? [],
    clouds: cloudsOf(figures, values),
    /** The same clouds around one company, which takes its seat before the others. */
    cloudsAround: (company: Company) => cloudsOf(figures, values, companies.indexOf(company)),
    /** The characters of a figure's longest number: a column gives every number that room, so its bars share one length. */
    longest(key: FigureKey): number {
      const known = longest.get(key)
      if (known !== undefined) return known
      const most = Math.max(0, ...(values[key] ?? []).map((value) => (value === null ? 0 : writeFigure(key, value).length)))
      longest.set(key, most)
      return most
    },
    placeOf: (symbol: string) => places.get(symbol) ?? null,
    /** The company a code names, by any of its listings. */
    find: (symbol: string) => companies.find((company) => company.symbol === symbol || company.otherSymbols.includes(symbol)) ?? null,
    /** The order a choice makes, the same object while its rules are the same. */
    orderFor(choice: Choice): Order | null {
      const rules = rulesOf(choice)
      if (rules.length === 0) return null
      const id = rules.map((rule) => [rule.key, rule.direction, rule.weight].join()).join(';')
      if (last?.id !== id) last = { id, order: orderCompanies(companies, spreads, rules) }
      return last.order
    },
  }
}

export function sameOrder(one: Order | null, other: Order | null): boolean {
  if (one === other) return true
  if (!one || !other || one.rows.length !== other.rows.length) return false
  return one.rows.every((row, index) => row.company === other.rows[index]!.company)
}
