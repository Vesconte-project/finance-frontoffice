/**
 * Display names for exchange codes. Presentation labelling only — this is not a
 * source of data semantics, and an unknown code is never guessed at.
 */
const EXCHANGE_DISPLAY_NAMES: Readonly<Record<string, string>> = {
  NASDAQ: 'Nasdaq',
  NMS: 'Nasdaq',
  NYQ: 'New York Stock Exchange',
  NYSEARCA: 'NYSE Arca',
}

/**
 * Where a listing is, as a reader would say it: the city, or the exchange where the exchange is
 * the name. By market identifier code (ISO 10383), then by the short code a source may send.
 */
const LISTED_IN: Readonly<Record<string, string>> = {
  ARCX: 'NYSE Arca',
  ASEX: 'Athens',
  BVMF: 'São Paulo',
  BMEX: 'Madrid',
  DSMD: 'Doha',
  MISX: 'Moscow',
  MTAA: 'Milan',
  ROCO: 'Taipei',
  XAMS: 'Amsterdam',
  XASE: 'NYSE American',
  XASX: 'Sydney',
  XBKK: 'Bangkok',
  XBOM: 'BSE India',
  XBRU: 'Brussels',
  XBUD: 'Budapest',
  XCNQ: 'CSE Canada',
  XCSE: 'Copenhagen',
  XDUB: 'Dublin',
  XETR: 'Xetra',
  XFRA: 'Frankfurt',
  XHEL: 'Helsinki',
  XHKG: 'Hong Kong',
  XICE: 'Reykjavik',
  XIDX: 'Jakarta',
  XIST: 'Istanbul',
  XJPX: 'Tokyo',
  XJSE: 'Johannesburg',
  XKLS: 'Kuala Lumpur',
  XKOS: 'Kosdaq',
  XKRX: 'Seoul',
  XLIS: 'Lisbon',
  XLON: 'London',
  XMAD: 'Madrid',
  XMEX: 'Mexico City',
  XMIL: 'Milan',
  XNAS: 'Nasdaq',
  XNSE: 'NSE India',
  XNYS: 'New York',
  XNZE: 'Wellington',
  XOSL: 'Oslo',
  XPAR: 'Paris',
  XPRA: 'Prague',
  XSAU: 'Riyadh',
  XSES: 'Singapore',
  XSHE: 'Shenzhen',
  XSHG: 'Shanghai',
  XSTO: 'Stockholm',
  XSWX: 'Zurich',
  XTAE: 'Tel Aviv',
  XTAI: 'Taipei',
  XTKS: 'Tokyo',
  XTSE: 'Toronto',
  XTSX: 'TSX Venture',
  XWAR: 'Warsaw',
  XWBO: 'Vienna',
  NASDAQ: 'Nasdaq',
  NMS: 'Nasdaq',
  NGM: 'Nasdaq',
  NCM: 'Nasdaq',
  NYSE: 'New York',
  NYQ: 'New York',
  NYSEARCA: 'NYSE Arca',
  LSE: 'London',
  XETRA: 'Xetra',
}

/** The place of a listing; a code this file does not know is shown as it came, never guessed at. */
export function placeOfListing({ exchange, exchangeMic }: { exchange: string | null; exchangeMic: string | null }): string | null {
  const known = [exchangeMic, exchange].map((code) => (code ? LISTED_IN[code.trim().toUpperCase()] : undefined)).find(Boolean)
  return known ?? exchange ?? exchangeMic
}

export function exchangeDisplayName(code: string | null): string | null {
  if (code === null) return null
  return EXCHANGE_DISPLAY_NAMES[code.trim().toUpperCase()] ?? null
}
