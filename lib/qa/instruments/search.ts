import type { InstrumentKind } from '../../instruments/kinds'
import { FUND_NAMES, nameOfCode } from './companies'

/**
 * The search board: rows as the backend would send them once the index lists
 * every kind. Countries, currencies, commodities and indicators keep their real
 * names and codes; companies and funds have made-up ones, read from the list the pages
 * use when a page names them too. `rank` is the row's
 * place over every kind, 1 the most wanted; the gaps leave room for the listings
 * the real index has between them.
 */
type BoardRow = {
  id: string
  kind: InstrumentKind
  code: string | null
  name: string
  line: string | null
  aliases: string[]
  rank: number
  symbol?: string
  exchange?: string
  hasSignals?: boolean
}

const thing = (kind: InstrumentKind, line: string) =>
  (rank: number, slug: string, name: string, code: string | null = null, aliases: string[] = []): BoardRow =>
    ({ id: `${kind}:${slug}`, kind, code, name, line, aliases, rank })

const country = thing('country', 'Country')
const currency = thing('currency', 'Currency')
const commodity = thing('commodity', 'Commodity')
const monthly = thing('macro', 'Indicator · monthly')
const weekly = thing('macro', 'Indicator · weekly')
const yields = thing('yields', 'Government yields')

const listing = (kind: 'company' | 'fund', line: string | null) =>
  (rank: number, symbol: string, name: string, exchange: string, aliases: string[] = []): BoardRow =>
    ({ id: symbol, kind, code: symbol, name, line, aliases, rank, symbol, exchange, hasSignals: false })

const company = listing('company', null)
const etf = listing('fund', 'ETF')

export const SEARCH_BOARD_ROWS: readonly BoardRow[] = [
  company(2, 'QAAO', 'Qa Apple Orchards Inc.', 'NMS'),
  company(4, 'QAGO', 'Qa Google Gardens Ltd', 'NMS'),
  company(60, 'QAAPW', 'Qa Appliance Works Inc.', 'NYQ'),
  company(140, 'QAADY', 'Qa Applied Dyes Corp.', 'NMS'),
  company(55, 'QANO.L', nameOfCode('QANO'), 'LSE'),
  company(300, 'QAEU.PA', 'Qa Euro Freight SA', 'PAR'),
  company(420, 'QALIS.LS', 'Qa Lisbon Water SA', 'LIS'),
  company(110, 'QADFC', 'Qa Deere Fields Corp.', 'NYQ'),
  company(210, 'QADL', 'Qa Delta Rail Corp.', 'NMS'),
  company(350, 'QAGRY', 'Qa Gold Royalty Corp.', 'NYQ'),
  company(260, 'QAGM', 'Qa Ridge Gold Mining Inc.', 'NYQ'),

  etf(3, 'QA500', FUND_NAMES.QA500, 'PCX', ['american stocks', 'Qa S&P 500 ETF']),
  etf(30, 'QATEC', FUND_NAMES.QATEC, 'NMS'),
  etf(24, 'QAWLD', FUND_NAMES.QAWLD, 'PCX'),
  etf(45, 'QAGLD', 'Qa Gold Shares ETF', 'PCX'),
  etf(170, 'QAGDX', 'Qa Gold Miners ETF', 'PCX'),
  etf(240, 'QAEUR', FUND_NAMES.QAEUR, 'PCX'),
  etf(190, 'QADIV', FUND_NAMES.QADIV, 'PCX'),
  etf(130, 'QAINF', 'Qa Inflation Protected Bond ETF', 'PCX'),

  country(20, 'united-states', 'United States', 'US'),
  country(70, 'germany', 'Germany', 'DE'),
  country(75, 'japan', 'Japan', 'JP'),
  country(72, 'united-kingdom', 'United Kingdom', 'GB'),
  country(90, 'france', 'France', 'FR'),
  country(95, 'portugal', 'Portugal', 'PT'),
  country(120, 'spain', 'Spain', 'ES'),
  country(180, 'netherlands', 'Netherlands', 'NL'),
  country(175, 'switzerland', 'Switzerland', 'CH'),
  country(270, 'denmark', 'Denmark', 'DK'),
  country(65, 'china', 'China', 'CN'),
  country(150, 'brazil', 'Brazil', 'BR'),

  currency(15, 'us-dollar', 'US dollar', 'USD'),
  currency(12, 'euro', 'Euro', 'EUR'),
  currency(40, 'japanese-yen', 'Japanese yen', 'JPY'),
  currency(42, 'pound-sterling', 'Pound sterling', 'GBP', ['British pound']),
  currency(80, 'swiss-franc', 'Swiss franc', 'CHF'),
  currency(115, 'canadian-dollar', 'Canadian dollar', 'CAD'),
  currency(125, 'australian-dollar', 'Australian dollar', 'AUD'),
  currency(100, 'chinese-yuan', 'Chinese yuan', 'CNY'),
  currency(230, 'swedish-krona', 'Swedish krona', 'SEK'),
  currency(280, 'danish-krone', 'Danish krone', 'DKK'),
  currency(145, 'brazilian-real', 'Brazilian real', 'BRL'),

  commodity(6, 'gold', 'Gold'),
  commodity(10, 'crude-oil', 'Crude oil'),
  commodity(35, 'silver', 'Silver'),
  commodity(50, 'natural-gas', 'Natural gas', null, ['Henry Hub']),
  commodity(85, 'copper', 'Copper'),

  monthly(8, 'us-inflation', 'US inflation', null, ['CPI', 'consumer prices']),
  monthly(38, 'euro-area-inflation', 'Euro area inflation', null, ['HICP', 'consumer prices']),
  monthly(48, 'us-unemployment', 'US unemployment', null, ['jobs']),
  monthly(28, 'fed-funds-rate', 'Fed funds rate', null, ['interest rates', 'FOMC']),
  weekly(200, 'us-jobless-claims', 'US jobless claims'),

  yields(18, 'united-states', 'US government bonds', null, ['US government yields', 'treasuries', '10 year', 'US 10-year Treasury yield']),
  yields(105, 'germany', 'German government bonds', null, ['German government yields', 'bunds']),
]

/** The index the backend sent with the board's rows after it: one list, as the search will read it. */
export async function withSearchBoard(response: Response): Promise<Response> {
  const sent: unknown = response.ok ? await response.json() : null
  const items = sent && typeof sent === 'object' && 'items' in sent && Array.isArray(sent.items) ? sent.items : []
  return Response.json({ ...(sent as object | null), items: [...items, ...SEARCH_BOARD_ROWS] }, { headers: { 'cache-control': 'private, no-store' } })
}
