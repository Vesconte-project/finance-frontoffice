import 'server-only'
import { maybe, object, oneOf, orNull, refuse, words, type Raw } from './contract'
import { costAndSizeOf, SIZES } from './fund-reader'
import { isNoMoney, type HeldFund, type NoMoney } from './held-funds'
import type { InstrumentKind } from './kinds'
import { lineOf, yearOf } from './moving-reader'

/** How the backend sends a fund that holds what a page is about, in `/related`: the part of its row that is one for bonds and for coins. */

export { SIZES }
/** What a page has no words for is told to the server's log: it is ours to mend. */
export const noWords = (kind: InstrumentKind, code: string) => { console.error(`[${kind}]`, `A code without words here: ${code}`) }
/** The answer has no source beside a change: nobody is named for the price of a fund. */
const COUNTING = { naming: () => refuse('change.sources'), basis: (change: Raw, where: string) => { oneOf('payouts')(change.basis, `${where}.basis`); return 'with payouts' as const } }

function noMoney(raw: Raw, where: string, kind: InstrumentKind): NoMoney | undefined {
  const code = maybe(words)(raw.missing, `${where}.missing`)
  if (code === null) return undefined
  if (isNoMoney(code)) return code
  noWords(kind, code)
  return 'unknown'
}

/** Its figures, each missing on its own. `unread`: a size that the answer does not have may exist; one that it has and cannot count says why itself. */
export function figuresOf(raw: Raw, where: string, kind: InstrumentKind, unread: boolean): Pick<HeldFund, 'cost' | 'size' | 'change' | 'line' | 'without'> {
  const { cost, size } = costAndSizeOf(raw, where), change = orNull((sent, at) => { const { change: made, whose } = yearOf(sent, at, COUNTING); return whose ? { ...made, late: [made.late, whose].filter(Boolean).join(', ') } : made })(raw.change, `${where}.change`)
  const known = size?.value != null && size.currency ? { value: size.value, currency: size.currency, date: size.date, source: size.source } : null
  const whyNot = !known && size ? noMoney(object(raw.netAssets, `${where}.netAssets`), `${where}.netAssets`, kind) : undefined
  const noSize = known ? undefined : whyNot ?? (unread ? 'unread' as const : undefined), noChange = change ? undefined : noMoney(raw, where, kind)
  return { cost, size: known, change, line: lineOf(raw.line, `${where}.line`), without: { ...(noSize ? { size: noSize } : {}), ...(noChange ? { change: noChange } : {}) } }
}
