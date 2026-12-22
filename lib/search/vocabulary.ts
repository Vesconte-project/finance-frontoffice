import type { InstrumentKind } from '../instruments/kinds'

/**
 * The words the ranking knows beyond the index itself. Data, not rules: each list
 * says what a word means, never which row a query should find. Everything here is
 * already folded (`fold` in ./text): lower case, no accents.
 */

/** Company forms and share classes. People leave them out, so they never count as missing. */
export const COMPANY_FORMS = new Set([
  'inc', 'incorporated', 'corp', 'corporation', 'co', 'company', 'companies', 'ltd', 'limited', 'llc', 'lp', 'plc', 'sa', 'se', 'ag', 'nv', 'bv', 'ab', 'asa',
  'as', 'oyj', 'abp', 'spa', 'sab', 'cv', 'kgaa', 'gmbh', 'sgps', 'pjsc', 'psc', 'jsc', 'tbk', 'bhd', 'berhad', 'kk', 'reit', 'trust', 'etf', 'fund', 'ucits', 'adr', 'ads',
  'holding', 'holdings', 'group', 'grupo', 'class', 'cl', 'common', 'stock', 'shares', 'share', 'ordinary', 'ord', 'preference', 'preferred', 'publ', 'registered', 'new', 'com', 'sponsored', 'aktiengesellschaft',
])

/** Words with one meaning in several languages, and everyday words for the same thing. */
export const SAME_WORD: readonly (readonly string[])[] = [
  ['gold', 'ouro', 'oro', 'xau', 'bullion'],
  ['silver', 'prata', 'plata', 'xag'],
  ['copper', 'cobre'],
  ['oil', 'petroleo', 'petroleum', 'crude'],
  ['gas', 'gaz'],
  ['wheat', 'trigo'],
  ['corn', 'milho', 'maize'],
  ['coffee', 'cafe'],
  ['sugar', 'acucar'],
  ['cocoa', 'cacau'],
  ['soybean', 'soybeans', 'soja'],
  ['cotton', 'algodao'],
  ['aluminum', 'aluminium', 'aluminio'],
  ['platinum', 'platina'],
  ['uranium', 'uranio'],
  ['dollar', 'dolar', 'dollars'],
  ['pound', 'libra'],
  ['yen', 'iene'],
  ['franc', 'franco'],
  ['yuan', 'renminbi', 'rmb'],
  ['krona', 'krone', 'coroa'],
  ['growth', 'crescimento'],
  ['interest', 'juro', 'juros'],
  ['rate', 'rates', 'taxa', 'taxas'],
  ['yield', 'yields', 'rendimento'],
  ['bond', 'bonds', 'obrigacoes', 'obrigacao', 'treasury', 'treasuries'],
  ['government', 'governo', 'sovereign'],
  ['debt', 'divida'],
  ['consumer', 'consumidor'],
  ['prices', 'price', 'precos', 'preco'],
  ['year', 'years', 'yr', 'y', 'anos', 'ano'],
  ['month', 'months', 'meses', 'mes'],
  ['bank', 'banco'],
  ['energy', 'energia'],
  ['water', 'agua'],
  ['technology', 'tecnologia', 'tech'],
  ['health', 'saude', 'healthcare'],
  ['world', 'mundo', 'global'],
  ['europe', 'europa', 'european', 'europeia', 'europeu'],
  ['market', 'bolsa', 'mercado'],
  ['ultrapro', '3x', 'leveraged'],
  ['ultra', '2x', 'leveraged'],
  ['short', 'bear', 'inverse', 'ultrashort'],
  ['miners', 'mining', 'mineiras'],
]

/** A second word that says what about it, and the tab that answers it, by kind. */
export type Topic = { words: readonly string[]; tabs: Partial<Record<InstrumentKind, string>> }

export const TOPICS: Readonly<Record<string, Topic>> = {
  income: { words: ['dividend', 'dividends', 'dividendo', 'dividendos', 'payout', 'distribution', 'distributions'], tabs: { company: 'fundamentals', fund: 'income' } },
  results: { words: ['earnings', 'results', 'resultados', 'eps', 'events', 'eventos', 'calendar', 'splits'], tabs: { company: 'events', macro: 'releases' } },
  accounts: { words: ['revenue', 'revenues', 'sales', 'receitas', 'vendas', 'profit', 'lucro', 'lucros', 'margin', 'margins', 'financials', 'balance', 'cash', 'cashflow', 'debt', 'divida', 'income'], tabs: { company: 'financials', fund: 'income' } },
  basics: { words: ['fundamentals', 'fundamentais', 'buybacks'], tabs: { company: 'fundamentals' } },
  value: { words: ['valuation', 'pe', 'multiple', 'multiples', 'avaliacao', 'expensive', 'cheap'], tabs: { company: 'valuation' } },
  ranking: { words: ['ranking', 'rankings', 'score', 'rank'], tabs: { company: 'rankings' } },
  links: { words: ['competitors', 'peers', 'concorrentes', 'suppliers', 'relationships', 'related'], tabs: { company: 'relationships' } },
  business: { words: ['business', 'segments', 'profile', 'products', 'negocio'], tabs: { company: 'business', fund: 'holdings' } },
  owners: { words: ['ownership', 'owners', 'shareholders', 'acionistas', 'insiders', 'capital'], tabs: { company: 'ownership' } },
  signals: { words: ['signals', 'technicals'], tabs: { company: 'signals' } },
  holdings: { words: ['holdings', 'constituents', 'composition', 'composicao', 'weights'], tabs: { fund: 'holdings' } },
  economy: { words: ['inflation', 'inflacao', 'economy', 'economia', 'gdp', 'pib', 'unemployment', 'desemprego', 'growth', 'cpi', 'jobs', 'debt', 'divida', 'rates', 'juros', 'interest'], tabs: { country: 'economy' } },
  companies: { words: ['companies', 'stocks', 'empresas', 'acoes', 'shares', 'equities', 'exporters', 'producers', 'miners', 'etfs', 'funds'], tabs: { country: 'companies', currency: 'companies', commodity: 'companies-and-funds' } },
  cross: { words: ['pairs', 'rates', 'crosses', 'cambio'], tabs: { currency: 'against-others' } },
  releases: { words: ['release', 'releases', 'dates', 'next', 'schedule'], tabs: { macro: 'releases' } },
  curve: { words: ['curve', 'curva', 'spread', 'inversion'], tabs: { yields: 'curve' } },
}

/** A second word that says which kind is meant, not what about it. An empty list adds nothing: every page has a price or a chart. */
export const KIND_WORDS: Readonly<Record<string, readonly InstrumentKind[]>> = {
  stock: ['company'], share: ['company'], shares: ['company'], company: ['company'], empresa: ['company'], acao: ['company'], acoes: ['company'], stocks: ['company'],
  etf: ['fund'], etfs: ['fund'], fund: ['fund'], funds: ['fund'], fundo: ['fund'], index: ['fund'], indice: ['fund'], tracker: ['fund'],
  currency: ['currency'], fx: ['currency'], forex: ['currency'], moeda: ['currency'], exchange: ['currency'], cambio: ['currency'],
  country: ['country'], pais: ['country'],
  commodity: ['commodity'], price: [], preco: [], cotacao: [], spot: ['commodity', 'currency'], futures: ['commodity'],
  chart: [], grafico: [], quote: [], today: [], hoje: [], indicator: ['macro'],
}

/** Languages whose names for countries and currencies are read from the platform (`Intl`), not listed here. */
export const NAME_LANGUAGES = ['en', 'pt', 'es', 'fr', 'de'] as const
