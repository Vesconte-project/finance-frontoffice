import 'server-only'
import type { CoinFunds } from './coin-funds'
import { each, flag, headOf, isPending, maybe, object, orNull, refuse, words } from './contract'
import { figuresOf, noWords, SIZES } from './held-funds-reader'
import type { HeldFund } from './held-funds'
import { instrumentHref } from './href'

/** The one place that knows how the backend sends the funds that hold a coin: `funds` of `/related`, asked for in `money`. */

const fundIn = (money: string, unread: boolean) => (item: unknown, where: string): HeldFund => {
  const raw = object(item, where), head = object(raw.instrument, `${where}.instrument`), key = words(head.id, `${where}.instrument.id`), figures = figuresOf(raw, where, 'crypto', unread)
  // The registry can hold one before it knows what it is, so its kind is not asked for.
  words(head.kind, `${where}.instrument.kind`)
  // Their sizes are drawn on one scale and their years are read side by side.
  if (figures.size && figures.size.currency !== money) refuse(`${where}.netAssets.currency`)
  if (figures.size && figures.size.value < 0) refuse(`${where}.netAssets.value`)
  if (figures.change && raw.currency !== money) refuse(`${where}.currency`)
  return { key, name: orNull(words)(head.name, `${where}.instrument.name`) ?? key, href: flag(head.hasPage, `${where}.instrument.hasPage`) ? instrumentHref('fund', key) : null, ...figures }
}

/** Null where the place waits: a coin without a reviewed fund, and a backend from before them. */
export function readCoinFunds(payload: unknown, id: string, money: string): CoinFunds | null {
  const { raw } = headOf(payload, id, 'crypto'), funds = maybe(each(fundIn(money, isPending(raw, SIZES))))(raw.funds, 'funds')
  if (funds?.length) return { money, funds }
  const none = maybe(words)(raw.noFunds, 'noFunds')
  if (none !== null && none !== 'few_funds') noWords('crypto', none)
  return null
}
