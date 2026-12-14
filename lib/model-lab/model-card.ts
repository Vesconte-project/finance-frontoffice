import type { CapabilityOption, ModelFlexibility } from './capabilities'
import type { Quote } from './contract'
import { MISSING_REASON } from '../missing-value'
import { amountText } from './composer-view'
import { reasonText, reasonWord } from './results'
import type { ContextPart } from './thesis-context-view'

/*
 * Composer5: the three facts on one model card (finance-backend ENG-892). "What it does" and the
 * flexibility come with the `model` option in the capabilities; the price of one variant comes
 * from the quote's `per_model`, so the card and the price line use one cost model. Every value is
 * served; none is derived here. A field an older backend does not send is `being-built`; a null
 * with its reason is `missing`; a price whose quote is still on its way is `loading`.
 */

export type ModelCardPrice = ContextPart<string> | Readonly<{ kind: 'loading' }>

export type ModelCardView = Readonly<{
  whatItDoes: ContextPart<string>
  flexibility: ContextPart<ModelFlexibility>
  price: ModelCardPrice
}>

/** The quote's states as the composer holds them. */
export type CardQuoteState = 'idle' | 'loading' | 'ready' | 'failed'

const missing = (reason: string | null | undefined) => ({ kind: 'missing' as const, word: reasonWord(reason ?? undefined), detail: reasonText(reason ?? undefined) })

function fact<T>(value: T | null | undefined, reason: string | null | undefined): ContextPart<T> {
  if (value === undefined) return { kind: 'being-built' }
  return value === null ? missing(reason) : { kind: 'value', value }
}

/**
 * One variant of this model, for the draft the composer shows. `quote` is the quote on screen
 * (null when there is none to show); `state` is the quote's state, `idle` when no quote is asked
 * for (no stocks yet, or a viewer who cannot run).
 */
export function modelCardPrice(model: string, quote: Quote | null, state: CardQuoteState): ModelCardPrice {
  // A quote on its way: the one on screen priced the previous draft, so its figure is not shown as this one's.
  if (state === 'loading') return { kind: 'loading' }
  if (!quote) {
    if (state === 'failed') return { kind: 'missing', word: MISSING_REASON.notLoaded, detail: 'The price did not load.' }
    return { kind: 'missing', word: MISSING_REASON.notCalculated, detail: 'No price for this draft yet.' }
  }
  if (quote.perModel === undefined) return { kind: 'being-built' }
  if (quote.perModel === null || !Array.isArray(quote.perModel)) return missing(quote.perModelUnavailable)
  const entry = quote.perModel.find((p) => p.model === model)
  if (!entry) return missing(null)
  if (entry.amount === null || !Number.isFinite(entry.amount)) return missing(entry.reason)
  return { kind: 'value', value: amountText(entry.amount, quote.unit) }
}

export function modelCardView(option: CapabilityOption, price: ModelCardPrice): ModelCardView {
  return {
    whatItDoes: fact(option.whatItDoes, option.factsReason),
    flexibility: fact(option.flexibility, option.factsReason),
    price,
  }
}
