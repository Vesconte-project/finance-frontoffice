import type { InstrumentKind } from '../../lib/instruments/kinds'

/**
 * Rows of the kinds other than companies and funds, as the backend will send them: real names and
 * codes, no values. `rank` is the row's place over every kind, 1 the most wanted; the gaps leave
 * room for the listings the real index has between them.
 */
const thing = (kind: InstrumentKind, line: string) =>
  (rank: number, slug: string, name: string, code: string | null = null, aliases: string[] = []) =>
    ({ id: `${kind}:${slug}`, kind, slug, code, name, line, aliases, rank })

const country = thing('country', 'Country')
const currency = thing('currency', 'Currency')
const commodity = thing('commodity', 'Commodity')
const monthly = thing('macro', 'Indicator · monthly')
const weekly = thing('macro', 'Indicator · weekly')
const yields = thing('yields', 'Government yields')

export const OTHER_ROWS = [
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
