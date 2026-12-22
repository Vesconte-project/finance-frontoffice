/**
 * What the homepage studies show. The accounts are filed figures; the ties and
 * the atlas are samples in the shape of the weekly atlas, for review only.
 */

/** Apple, fiscal year 2026, from the consolidated statements in its Form 10-K. USD millions. */
export const APPLE_YEAR = {
  company: 'Apple',
  ticker: 'AAPL',
  period: 'Fiscal year 2026',
  periodEnd: '2026-09-26',
  form: '10-K',
  filed: '2026-11-03',
  accession: '0000320193-26-000026',
  netSales: 478_834,
  costOfSales: 245_232,
  grossMargin: 233_602,
  research: 45_765,
  selling: 29_774,
  operatingIncome: 158_063,
  otherIncome: 1_174,
  incomeTax: 27_062,
  netIncome: 132_175,
  dividends: 15_721,
  repurchases: 86_390,
} as const

export const SAMPLE_WEEK = '2026-10-16'

/** The five strongest ties of one company on the weekly atlas, strongest first. */
export const SAMPLE_TIES = {
  ticker: 'AAPL',
  name: 'Apple',
  neighbours: [
    { ticker: 'MSFT', name: 'Microsoft', strength: 1 },
    { ticker: 'AVGO', name: 'Broadcom', strength: 0.86 },
    { ticker: 'TSM', name: 'TSMC', strength: 0.74 },
    { ticker: 'GOOGL', name: 'Alphabet', strength: 0.63 },
    { ticker: 'COST', name: 'Costco', strength: 0.5 },
  ],
} as const

export type AtlasZone = {
  zoneId: string
  label: string
  memberCount: number
  x: number
  y: number
  ring: readonly (readonly [number, number])[]
  leaders: readonly { ticker: string; name: string }[]
}

function coast(x: number, y: number, width: number, height: number, seed: number): [number, number][] {
  let state = seed
  const random = () => {
    state = (state * 1664525 + 1013904223) % 4294967296
    return state / 4294967296
  }
  const waves = [2, 3, 5, 7].map((turns) => ({ turns, size: (0.2 / Math.sqrt(turns)) * (0.7 + random() * 0.6), phase: random() * Math.PI * 2 }))
  return Array.from({ length: 48 }, (_, index) => {
    const angle = (index / 48) * Math.PI * 2
    const reach = waves.reduce((sum, wave) => sum + Math.sin(angle * wave.turns + wave.phase) * wave.size, 1)
    return [Number((x + Math.cos(angle) * width * reach).toFixed(3)), Number((y + Math.sin(angle) * height * reach).toFixed(3))]
  })
}

const zone = (zoneId: string, label: string, memberCount: number, x: number, y: number, width: number, height: number, seed: number, leaders: AtlasZone['leaders']): AtlasZone =>
  ({ zoneId, label, memberCount, x, y, ring: coast(x, y, width, height, seed), leaders })

/** Zones of a week's atlas: an outline, a name, and the companies that lead each one. Units run 0..160 by 0..100. */
export const SAMPLE_ZONES: readonly AtlasZone[] = [
  zone('semiconductors', 'Semiconductors', 214, 44, 30, 17, 12, 11, [{ ticker: 'NVDA', name: 'Nvidia' }, { ticker: 'TSM', name: 'TSMC' }, { ticker: 'ASML', name: 'ASML' }]),
  zone('software', 'Software', 388, 80, 22, 15, 11, 29, [{ ticker: 'MSFT', name: 'Microsoft' }, { ticker: 'ORCL', name: 'Oracle' }]),
  zone('banks', 'Banks', 512, 118, 40, 20, 15, 47, [{ ticker: 'JPM', name: 'JPMorgan' }, { ticker: 'HSBC', name: 'HSBC' }, { ticker: 'SAN', name: 'Santander' }]),
  zone('energy', 'Oil and gas', 236, 129, 78, 15, 10, 83, [{ ticker: 'XOM', name: 'Exxon Mobil' }, { ticker: 'SHEL', name: 'Shell' }]),
  zone('pharma', 'Pharmaceuticals', 297, 30, 70, 16, 12, 131, [{ ticker: 'LLY', name: 'Eli Lilly' }, { ticker: 'NVO', name: 'Novo Nordisk' }]),
  zone('retail', 'Retail', 261, 72, 56, 14, 9, 173, [{ ticker: 'COST', name: 'Costco' }, { ticker: 'HD', name: 'Home Depot' }]),
  zone('utilities', 'Utilities', 158, 88, 83, 14, 8, 211, [{ ticker: 'NEE', name: 'NextEra' }, { ticker: 'IBE', name: 'Iberdrola' }]),
]
