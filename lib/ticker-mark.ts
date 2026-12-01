import { exchangeDisplayName } from './exchange-names'

/**
 * How a ticker is drawn in search results and the compact header: the local
 * code the reader types, the venue suffix dimmed beside it, and the venue's
 * name. Presentation only. A suffix or exchange code not listed here is never
 * guessed at: the whole symbol stays the code and no venue is named.
 *
 * Venues are named by their city, as readers say them ("Copenhagen", "Tokyo"),
 * except where a city has two venues (Xetra and Frankfurt, Seoul and Kosdaq,
 * NSE and BSE India) and in the US, where the exchange is the name (Nasdaq, NYSE).
 *
 * Suffixes follow the symbol convention the index already uses (`.CO`, `.SZ`,
 * `.HK`; see `lib/currency.ts`). US listings carry no suffix; their venue comes
 * from the index's exchange code through `exchangeDisplayName`.
 */
const SUFFIX_VENUES: Readonly<Record<string, string>> = {
  AS: 'Amsterdam',
  AX: 'Sydney',
  BO: 'BSE India',
  BR: 'Brussels',
  CO: 'Copenhagen',
  DE: 'Xetra',
  F: 'Frankfurt',
  HE: 'Helsinki',
  HK: 'Hong Kong',
  KQ: 'Kosdaq',
  KS: 'Seoul',
  L: 'London',
  LS: 'Lisbon',
  MC: 'Madrid',
  MI: 'Milan',
  NS: 'NSE India',
  OL: 'Oslo',
  PA: 'Paris',
  SA: 'São Paulo',
  SI: 'Singapore',
  SR: 'Riyadh',
  SS: 'Shanghai',
  ST: 'Stockholm',
  SW: 'Zurich',
  SZ: 'Shenzhen',
  T: 'Tokyo',
  TO: 'Toronto',
  TW: 'Taipei',
  VI: 'Vienna',
}

/* US exchange codes the index carries (the venue has no suffix). Short names,
   as a reader would say them; `exchangeDisplayName` covers the rest. */
const US_VENUES: Readonly<Record<string, string>> = {
  NMS: 'Nasdaq',
  NGM: 'Nasdaq',
  NCM: 'Nasdaq',
  NYQ: 'NYSE',
  ASE: 'NYSE American',
  PCX: 'NYSE Arca',
}

export type TickerMark = {
  /** The local code, as listed on its venue: `NOVO-B`, `000858`, `AAPL`. */
  code: string
  /** The venue suffix with its dot, `.CO`; null for a symbol without a known suffix. */
  suffix: string | null
  /** The venue's name, `Copenhagen`, `Nasdaq`; null when neither the suffix nor the exchange code is known. */
  venue: string | null
}

export function tickerMark(symbol: string, exchange: string | null = null): TickerMark {
  const clean = symbol.trim().toUpperCase()
  const dot = clean.lastIndexOf('.')
  if (dot > 0) {
    const key = clean.slice(dot + 1)
    const venue = SUFFIX_VENUES[key]
    if (venue) return { code: clean.slice(0, dot), suffix: `.${key}`, venue }
  }
  const code = exchange?.trim().toUpperCase() ?? ''
  return { code: clean, suffix: null, venue: US_VENUES[code] ?? exchangeDisplayName(exchange) }
}
