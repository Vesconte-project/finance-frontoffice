/** Every code there is. A currency's other names also hold things that look like one: "RMB", "NIS". */
const CODES: ReadonlySet<string> = new Set(Intl.supportedValuesOf('currency'))

/**
 * The code of a currency in a row of the search list. The list gives one to listings alone, and a currency's stands among its
 * other names ("EUR"). Null for a row that is no currency, and for one with no code or more than one, where nothing says which it is.
 */
export function currencyCode(row: { kind?: unknown; code?: unknown; aliases?: unknown }): string | null {
  if (row.kind !== 'currency') return null
  if (typeof row.code === 'string' && row.code) return row.code
  const found = (Array.isArray(row.aliases) ? row.aliases : []).filter((name) => CODES.has(name))
  return found.length === 1 ? found[0] : null
}
