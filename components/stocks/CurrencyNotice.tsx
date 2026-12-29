import type { CanonicalAvailability } from '@/lib/canonical-research'
import { currencyUnit } from '@/lib/currency'
import styles from './CurrencyNotice.module.css'

type Part = { label: string; read: (CanonicalAvailability & { rows?: unknown[] }) | null | undefined }

/** A part of a tab that stays as reported, and the label of its amounts. */
type Kept = { label: string; currency: string | null }

/** The parts of a tab that were asked for in the display currency but stay as reported. */
export function keptAsReported(parts: readonly Part[]): Kept[] {
  return parts.flatMap(({ label, read }) => {
    if (!read?.available || !read.rows?.length || !read.displayCurrency || read.displayCurrency.converted) return []
    const rows = read.rows as Array<{ currency?: string | null }>
    return [{ label, currency: rows.find((row) => row.currency)?.currency ?? null }]
  })
}

function list(items: readonly string[]): string {
  if (items.length <= 1) return items[0] ?? ''
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`
}

/**
 * One line at the top of a ticker tab when a display currency is chosen and
 * some of the tab stays as reported, because the backend has no rate for some
 * of its dates. Each part is shown whole in one currency, never mixed; this
 * says which one when they all share it.
 */
export default function CurrencyNotice({ display, listing, kept, summaryConverted }: {
  /** The currency asked for, or null. */
  display: string | null
  /** The label of the listing's prices, or null when they have none. */
  listing: string | null
  /** Parts that stay as reported (`keptAsReported`). */
  kept: readonly Kept[]
  /** Whether the page's prices and market values are in `display`. */
  summaryConverted: boolean
}) {
  if (!display || display === currencyUnit(listing)?.currency) return null
  const stays = summaryConverted ? kept : [{ label: 'prices and market values', currency: listing }, ...kept]
  if (!stays.length) return null
  const text = list(stays.map(({ label }) => label))
  const codes = [...new Set(stays.map(({ currency }) => currencyUnit(currency)?.currency ?? currency))]
  return (
    <p className={styles.notice} role="note" data-currency-notice={display}>
      <span>Shown in {display}.</span> {text[0].toUpperCase() + text.slice(1)} {stays.length === 1 && !/s$/.test(stays[0].label) ? 'stays' : 'stay'} {codes.length === 1 && codes[0] ? `in ${codes[0]}` : 'as reported'}: some of their dates have no {display} rate, and a chart never mixes currencies.
    </p>
  )
}
