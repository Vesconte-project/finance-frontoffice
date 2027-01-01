import { currencyCode } from './currency-code'

/** What the search list, as the backend sends it, says of its funds and of every instrument that is no listing. */
export type ListedFund = {
  symbol: string
  name: string
  /** What it is, in the registry's words: "ETF", "Country fund". */
  line: string | null
  /** The currency it trades in. */
  currency: string | null
}

/** What the list says of an instrument that is no listing: a country, a currency, a central bank. */
export type ListedInstrument = { name: string; code: string | null; line: string | null }

/** The funds by ticker, and every instrument that is no listing by its id (`central-bank:norges-bank`). */
export type Listed = { funds: ReadonlyMap<string, ListedFund>; others: ReadonlyMap<string, ListedInstrument> }

const word = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : null)

/** The funds of the search list. Throws when the answer is not one. */
export function fundsOf(payload: unknown): Listed['funds'] {
  const items = (payload as { items?: unknown } | null)?.items
  if (!Array.isArray(items)) throw new Error('The search list has no items')
  const funds = new Map<string, ListedFund>()
  for (const item of items as Record<string, unknown>[]) {
    const symbol = word(item?.id)?.toUpperCase()
    if (item?.kind !== 'fund' || !symbol || symbol.includes(':')) continue
    funds.set(symbol, { symbol, name: word(item.name) ?? symbol, line: word(item.line), currency: word(item.currency) })
  }
  return funds
}

/** The instruments of the search list that are no listing, so that one without figures still has its page. */
export function othersOf(payload: unknown): Listed['others'] {
  const items = (payload as { items?: unknown } | null)?.items
  return new Map((Array.isArray(items) ? items as Record<string, unknown>[] : []).flatMap((item) => {
    const id = word(item?.id), name = word(item?.name)
    return id?.includes(':') && id === `${item.kind}:${item.slug}` && name ? [[id, { name, code: word(item.code) ?? currencyCode(item), line: word(item.line) }] as const] : []
  }))
}
