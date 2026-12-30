import type { InstrumentKind } from '../instruments/kinds'

/**
 * The words the ranking knows beyond the index itself. Data, not rules: each list
 * says what a word means, never which row a query should find. Everything here is
 * already folded (`fold` in ./text): lower case, no accents.
 */

/** Company forms and share classes. People leave them out, so they never count as missing, and none is the start of another word. */
export const COMPANY_FORMS = new Set([
  'inc', 'incorporated', 'corp', 'corporation', 'co', 'company', 'companies', 'ltd', 'limited', 'llc', 'lp', 'plc', 'sa', 'se', 'ag', 'nv', 'bv', 'ab', 'asa',
  'as', 'oyj', 'abp', 'spa', 'sab', 'cv', 'kgaa', 'gmbh', 'sgps', 'pjsc', 'psc', 'jsc', 'tbk', 'bhd', 'berhad', 'kk', 'reit', 'trust', 'etf', 'etfs', 'fund', 'funds', 'adr', 'ads',
  'holding', 'holdings', 'group', 'grupo', 'class', 'cl', 'common', 'stock', 'shares', 'share', 'ordinary', 'ord', 'preference', 'preferred', 'publ', 'registered', 'com', 'sponsored', 'aktiengesellschaft',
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
  ['bank', 'banks', 'banco'],
  ['energy', 'energia'],
  ['water', 'agua'],
  ['technology', 'tecnologia', 'tech'],
  ['health', 'saude', 'healthcare'],
  ['world', 'mundo'],
  ['europe', 'europa', 'european', 'europeia', 'europeu'],
  ['market', 'bolsa', 'mercado'],
  ['ultrapro', '3x', 'leveraged'],
  ['ultra', '2x', 'leveraged'],
  ['short', 'bear', 'inverse', 'ultrashort'],
  ['miners', 'mining', 'mineiras'],
]

/** A second word that says what about it, and the tab that answers it, by kind. The first topic with a tab for the kind wins. */
export type Topic = { words: readonly string[]; tabs: Partial<Record<InstrumentKind, string>> }

export const TOPICS: Readonly<Record<string, Topic>> = {
  dividends: { words: ['dividend', 'dividends', 'dividendo', 'dividendos', 'payout', 'pays', 'paga', 'distribution', 'distributions'], tabs: { company: 'fundamentals', index: 'history', fund: 'income' } },
  income: { words: ['income'], tabs: { company: 'financials', fund: 'income' } },
  results: { words: ['earnings', 'results', 'result', 'report', 'reports', 'resultados', 'resultado', 'eps'], tabs: { company: 'events', index: 'value' } },
  calendar: { words: ['calendar', 'calendario', 'events', 'eventos', 'splits', 'dates', 'schedule'], tabs: { company: 'events', country: 'calendar', macro: 'releases', 'central-bank': 'rate-changes' } },
  accounts: { words: ['revenue', 'revenues', 'sales', 'receitas', 'vendas', 'profit', 'profits', 'lucro', 'lucros', 'margin', 'margins', 'lucrou', 'financials', 'balance', 'sheet', 'balanco', 'cash', 'flow', 'cashflow', 'net', 'debt', 'divida'], tabs: { company: 'financials', index: 'value' } },
  basics: { words: ['fundamentals', 'fundamentais', 'buybacks'], tabs: { company: 'fundamentals', index: 'value' } },
  value: { words: ['valuation', 'pe', 'multiple', 'multiples', 'avaliacao', 'cap', 'capitalization', 'capitalizacao', 'expensive', 'cheap', 'overvalued', 'undervalued'], tabs: { company: 'valuation', index: 'value', country: 'market', currency: 'value' } },
  ranking: { words: ['ranking', 'rankings', 'score', 'rank'], tabs: { company: 'rankings' } },
  links: { words: ['competitors', 'peers', 'concorrentes', 'suppliers', 'relationships', 'related'], tabs: { company: 'relationships' } },
  business: { words: ['business', 'segments', 'profile', 'products', 'negocio'], tabs: { company: 'business', fund: 'holdings' } },
  owners: { words: ['ownership', 'owners', 'owner', 'owns', 'dono', 'donos', 'controla', 'shareholders', 'acionistas', 'insider', 'insiders', 'holders', 'capital'], tabs: { company: 'ownership', crypto: 'owners' } },
  signals: { words: ['signals', 'technicals'], tabs: { company: 'signals' } },
  members: { words: ['holdings', 'constituents', 'members', 'composition', 'composicao', 'weights'], tabs: { fund: 'holdings', index: 'members', macro: 'inside' } },
  exposure: { words: ['exposure', 'sectors', 'setores'], tabs: { fund: 'exposure', country: 'market' } },
  returns: { words: ['returns', 'return', 'performance', 'history', 'historico', 'rentabilidade'], tabs: { index: 'history' } },
  cost: { words: ['cost', 'costs', 'fee', 'fees', 'expense', 'custo', 'custos', 'comissao'], tabs: {} },
  breadth: { words: ['breadth', 'mood'], tabs: { index: 'breadth' } },
  economy: { words: ['inflation', 'inflacao', 'economy', 'economia', 'gdp', 'pib', 'unemployment', 'desemprego', 'growth', 'cpi', 'jobs'], tabs: { country: 'economy', commodity: 'economy' } },
  rates: { words: ['rates', 'rate', 'juros', 'interest'], tabs: { country: 'rates-currency', currency: 'rates', 'central-bank': 'path' } },
  trade: { words: ['debt', 'divida', 'deficit', 'trade', 'exports', 'imports', 'exportacoes', 'importacoes'], tabs: { country: 'debt-trade' } },
  property: { words: ['property', 'housing', 'house', 'houses', 'home', 'homes', 'mortgage', 'mortgages', 'imobiliario', 'habitacao', 'casa', 'casas'], tabs: { country: 'property' } },
  living: { words: ['living', 'vida', 'electricity', 'eletricidade'], tabs: { country: 'cost-of-living' } },
  companies: { words: ['companies', 'stocks', 'empresas', 'acoes', 'shares', 'equities', 'exporters', 'producers', 'miners'], tabs: { country: 'companies', commodity: 'companies', crypto: 'funds-companies', yields: 'stocks', credit: 'companies' } },
  supply: { words: ['supply', 'demand', 'production', 'inventories', 'producao', 'oferta', 'procura'], tabs: { commodity: 'supply-demand', crypto: 'supply-use', yields: 'supply' } },
  futures: { words: ['futures', 'futuros'], tabs: { commodity: 'futures', crypto: 'market', index: 'funds' } },
  forecast: { words: ['forecast', 'forecasts', 'consensus', 'expected', 'expectations', 'previsao', 'previsoes'], tabs: { macro: 'expected', 'central-bank': 'path' } },
  releases: { words: ['release', 'releases'], tabs: { macro: 'releases' } },
  meetings: { words: ['meeting', 'meetings', 'decision', 'decisions', 'reuniao', 'decisao'], tabs: { 'central-bank': 'rate-changes' } },
  curve: { words: ['curve', 'curva', 'spread', 'inversion'], tabs: { yields: 'curve' } },
  ratings: { words: ['rating', 'ratings', 'quality'], tabs: { credit: 'quality' } },
  defaults: { words: ['default', 'defaults', 'incumprimento'], tabs: { credit: 'defaults' } },
  refinancing: { words: ['refinancing', 'maturity', 'maturities'], tabs: { credit: 'refinancing' } },
}

/** Words that ask this of a country alone: gas is a commodity by itself, and a cost by itself is a fund's. */
export const ASKED_OF_A_COUNTRY: Readonly<Record<string, readonly (readonly string[])[]>> = {
  living: [['gas'], ['price', 'level'], ['price', 'levels'], ['cost', 'living'], ['custo', 'vida']],
}

/** A second word that says which kind is meant, not what about it. No word is also a topic. */
export const KIND_WORDS: Readonly<Record<string, readonly InstrumentKind[]>> = {
  stock: ['company'], share: ['company'], company: ['company'], empresa: ['company'], acao: ['company'],
  etf: ['fund'], etfs: ['fund'], fund: ['fund'], funds: ['fund'], fundo: ['fund'], fundos: ['fund'], tracker: ['fund'], index: ['index', 'fund'], indice: ['index', 'fund'],
  currency: ['currency'], fx: ['currency'], forex: ['currency'], moeda: ['currency'], exchange: ['currency'], cambio: ['currency'],
  country: ['country'], pais: ['country'], crypto: ['crypto'], cripto: ['crypto'],
  commodity: ['commodity'], spot: ['commodity', 'currency'], indicator: ['macro'],
}

/**
 * Words of a question that say nothing about what is looked for: every page has a
 * price, a chart and today. They count when a name has them ("Best Buy") and are
 * left out when nothing does ("best dividend etf").
 */
export const ADDS_NOTHING = new Set([
  'price', 'prices', 'preco', 'precos', 'cotacao', 'chart', 'grafico', 'quote', 'value', 'valor', 'news', 'noticias', 'date', 'data', 'live', 'ratio', 'per', 'capita', 'market', 'mercado',
  'today', 'hoje', 'now', 'agora', 'latest', 'current', 'atual', 'next', 'proxima', 'proximo', 'new', 'annual', 'anual', 'best', 'top', 'melhor', 'melhores', 'buy', 'sell', 'comprar', 'vender',
  'how', 'much', 'many', 'what', 'whats', 'when', 'which', 'who', 'is', 'are', 'was', 'does', 'did', 'an', 'my', 'on', 'at', 'with', 'about',
  'quanto', 'quantos', 'custa', 'vale', 'qual', 'quais', 'quando', 'quem', 'como', 'que', 'um', 'uma', 'esta', 'os', 'as', 'no', 'na', 'ao',
])

/** Languages whose names for countries and currencies are read from the platform (`Intl`), and where each puts the word for the money: "Swiss franc", "franco suíço". */
export const NAME_LANGUAGES = { en: 'last', de: 'last', pt: 'first', es: 'first', fr: 'first' } as const

/** "Novo shekel", "nouveau dollar": the adjective some languages put before the money. */
export const NEW_MONEY = new Set(['novo', 'nuevo', 'nouveau', 'nouvel'])
