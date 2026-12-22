/**
 * Made-up companies for three of the four readings, for review only: no company here exists and
 * no score, tie or date was read anywhere. The same companies run through all three, so the one
 * being read carries over from one reading to the next.
 */
export type Sector = 'tech' | 'health' | 'finance' | 'consumer' | 'industry' | 'resources'
export const SECTORS: readonly { key: Sector; label: string }[] = [
  { key: 'tech', label: 'Tech' }, { key: 'health', label: 'Health' }, { key: 'finance', label: 'Finance' },
  { key: 'consumer', label: 'Consumer' }, { key: 'industry', label: 'Industry' }, { key: 'resources', label: 'Resources' },
]
export const sectorLabel = (sector: Sector) => SECTORS.find((item) => item.key === sector)!.label

export type Company = { ticker: string; name: string; sector: Sector }

/** Twenty companies, sector by sector. */
export const COMPANIES: readonly Company[] = ([
  ['QAL', 'Castellan Software', 'tech'], ['QAQ', 'Corran Circuits', 'tech'], ['QAU', 'Orrin Data', 'tech'],
  ['QAG', 'Brightwell Health', 'health'], ['QAS', 'Ashdown Pharma', 'health'], ['QAR', 'Marlow Devices', 'health'],
  ['QAK', 'Harrow Insurance', 'finance'], ['QAP', 'Selbourne Bank', 'finance'], ['QAF', 'Quarry & Finch', 'finance'],
  ['QAA', 'Northgate Foods', 'consumer'], ['QAN', 'Vale Orchard', 'consumer'], ['QAO', 'Kestrel Air', 'consumer'],
  ['QAB', 'Alder Rail', 'industry'], ['QAH', 'Tamar Shipping', 'industry'], ['QAC', 'Meridian Glass', 'industry'], ['QAM', 'Penrose Tools', 'industry'],
  ['QAD', 'Copperline Energy', 'resources'], ['QAE', 'Halden Water', 'resources'], ['QAI', 'Ostrava Steel', 'resources'], ['QAJ', 'Lindqvist Paper', 'resources'],
] as const).map(([ticker, name, sector]) => ({ ticker, name, sector }))

export const companyAt = (ticker: string) => Math.max(0, COMPANIES.findIndex((company) => company.ticker === ticker))

/* ---------------- Ties ---------------- */

const NEAR: Partial<Record<string, number>> = {
  'industry resources': 0.43, 'consumer industry': 0.36, 'finance tech': 0.35, 'consumer finance': 0.33, 'consumer health': 0.31, 'finance industry': 0.32, 'health tech': 0.29, 'consumer resources': 0.28,
}
const jitter = (a: number, b: number) => (((a * 7 + 3) * (b * 11 + 5) * 37) % 100) / 100

function tie(a: number, b: number): number {
  const [low, high] = a < b ? [a, b] : [b, a]
  const one = COMPANIES[low].sector, other = COMPANIES[high].sector
  const base = one === other ? 0.5 : NEAR[[one, other].sort().join(' ')] ?? 0.14
  return Math.round((base + jitter(low, high) * (one === other ? 0.22 : 0.16)) * 100) / 100
}

export type Tie = { company: number; value: number }
/** Each company's five strongest ties, strongest first. A tie reads the same from both sides. */
export const TIES: readonly (readonly Tie[])[] = COMPANIES.map((_, from) => COMPANIES
  .map((__, to) => ({ company: to, value: from === to ? 0 : tie(from, to) }))
  .sort((a, b) => b.value - a.value || a.company - b.company)
  .slice(0, 5))

/* ---------------- Ranking ---------------- */

export const MEASURES = [
  { key: 'health', label: 'Financial health', weight: 40 },
  { key: 'value', label: 'Price', weight: 35 },
  { key: 'potential', label: 'Growth', weight: 25 },
] as const

export type Measure = 0 | 1 | 2
export type Order = 'score' | Measure
export type Ranked = { company: number; parts: readonly (number | null)[]; score: number }

/** How many companies the long-term ranking holds, and how many of them stand under the lens at once. */
export const RANKED_COMPANIES = 575
export const TEN = 10

/**
 * The first twenty of the long-term ranking and their three measures. The score is the weighted
 * sum of the measures that were scored, so it can be checked by hand.
 */
export const RANKING: readonly Ranked[] = ([
  ['QAE', 96, 88, 84], ['QAL', 93, 78, 95], ['QAG', 90, 84, 82], ['QAA', 88, 91, 68], ['QAO', 72, 94, 86],
  ['QAK', 85, 87, 66], ['QAJ', 78, 89, 64], ['QAQ', 81, 58, 97], ['QAB', 83, 72, 67], ['QAS', 76, 69, 79],
  ['QAR', 88, 54, 75], ['QAU', 74, 57, 90], ['QAD', 70, 90, 49], ['QAP', 79, 76, 50], ['QAC', 68, 72, null],
  ['QAM', 81, 61, 58], ['QAN', 64, 77, 61], ['QAH', 57, 83, 60], ['QAF', 72, 66, 55], ['QAI', 59, 80, 52],
] as const).map(([ticker, ...parts]) => {
  const scored = parts.reduce<number>((sum, part, index) => sum + (part === null ? 0 : MEASURES[index].weight), 0)
  return { company: companyAt(ticker), parts, score: Math.round(parts.reduce<number>((sum, part, index) => sum + (part ?? 0) * MEASURES[index].weight, 0) / scored) }
})

export const placeOf = (company: number) => Math.max(0, RANKING.findIndex((row) => row.company === company))

/** The places of ten rows under an order; a measure that was not scored stands last. */
export function placesBy(rows: readonly Ranked[], order: Order): number[] {
  const value = (row: number) => (order === 'score' ? rows.length - row : rows[row].parts[order] ?? -1)
  const sorted = rows.map((_, row) => row).sort((a, b) => value(b) - value(a) || a - b)
  return rows.map((_, row) => sorted.indexOf(row))
}

/** This week's free ranking: one sector on one lens, ten companies, no weights. */
export const WEEKLY = { sector: 'Communication Services', lens: 'income', scores: [88, 85, 82, 79, 77, 74, 72, 69, 67, 64] } as const

/** All 575 long-term scores in twenty steps of four points, 11 to 90. The last seven steps hold the top 25. */
export const STANDING = { from: 11, step: 4, top: 7, counts: [5, 9, 17, 30, 47, 67, 80, 82, 73, 58, 41, 26, 15, 7, 4, 5, 3, 1, 3, 2] } as const

/* ---------------- Calendar ---------------- */

export type Report = { name: string; ticker: string; sector: Sector; /** Market value, $ billions. */ size: number }
export type Day = { date: string; closed?: string; reports: readonly Report[] }

const S: Record<string, Sector> = { t: 'tech', h: 'health', f: 'finance', c: 'consumer', i: 'industry', r: 'resources' }
/** The others get their letters in turn: QBA, QBB... */
let turn = 0
const nextTicker = () => { const at = turn++; return `Q${String.fromCharCode(66 + Math.floor(at / 26))}${String.fromCharCode(65 + (at % 26))}` }
/** "QAG 212" for one of the twenty, "h Elswick Care 96" for any other. */
const read = (line: string): Report => {
  const words = line.split(' '), size = Number(words.pop())
  if (words[0].startsWith('QA')) {
    const company = COMPANIES[companyAt(words[0])]
    return { ...company, size }
  }
  return { sector: S[words.shift()!], name: words.join(' '), ticker: nextTicker(), size }
}
const day = (date: string, ...lines: string[]): Day => ({ date, reports: lines.map(read).sort((a, b) => b.size - a.size) })
const closed = (date: string, why: string): Day => ({ date, closed: why, reports: [] })

/** Twenty weekdays, four weeks. */
export const DAYS: readonly Day[] = [
  day('2026-12-21', 'QAN 118', 'i Dunmore Tools 64', 'f Pelham Capital 41'),
  day('2026-12-22', 'QAG 262', 'QAC 74', 't Iver Systems 88', 'r Kelso Mining 39', 'c Oakham Stores 27'),
  day('2026-12-23', 'QAL 318', 'QAB 121', 'h Elswick Care 96', 'c Calder Foods 58', 'QAJ 44', 'i Marden Aerospace 36', 'f Lorne Bank 31'),
  day('2026-12-24', 'QAE 92', 'c Rothbury Motors 47', 't Zeal Data 24'),
  closed('2026-12-25', 'Christmas Day'),
  day('2026-12-28', 'c Hollis Foods 71', 'r Yarrow Water 33'),
  day('2026-12-29', 'QAM 82', 'h Quill Pharma 104', 'f Arden Insurance 29'),
  day('2026-12-30', 'i Thorne Rail 66', 't Garrick Circuits 91', 'r Ulver Energy 28'),
  day('2026-12-31', 'c Bexley Stores 38'),
  closed('2027-01-01', 'New Year’s Day'),
  day('2027-01-04', 'QAR 134', 'i Farrow Tools 52', 'r Stanway Mining 61'),
  day('2027-01-05', 'QAA 176', 'QAH 97', 't Norland Systems 143', 'h Wexcombe Care 48'),
  day('2027-01-06', 'QAQ 287', 'f Jarrow Capital 112', 'c Vesper Motors 86', 'QAI 59'),
  day('2027-01-07', 'QAD 203', 'QAO 88', 'i Calder Aerospace 77', 'h Marden Pharma 121', 'f Oakham Bank 64'),
  day('2027-01-08', 'c Thorne Foods 54', 't Pelham Data 69'),
  day('2027-01-11', 'f Dunmore Bank 188', 'r Iver Energy 94', 'i Bexley Rail 43', 'QAS 156'),
  day('2027-01-12', 'QAK 231', 'f Hollis Capital 142', 'f Kelso Insurance 97', 't Lorne Circuits 126', 'c Elswick Stores 72', 'h Arden Devices 55', 'i Zeal Aerospace 38'),
  day('2027-01-13', 'QAP 352', 'f Rothbury Bank 204', 't Yarrow Systems 98', 'r Quill Mining 63', 'c Garrick Foods 81', 'h Ulver Care 44'),
  day('2027-01-14', 'QAU 246', 'QAF 119', 'i Norland Rail 92', 'h Stanway Pharma 137', 'c Jarrow Motors 58'),
  day('2027-01-15', 'f Farrow Bank 161', 'r Vesper Water 47', 'i Wexcombe Tools 69'),
]

export const totalOf = (item: Day) => item.reports.reduce((sum, report) => sum + report.size, 0)
export const worth = (billions: number) => (billions >= 1000 ? `$${(billions / 1000).toFixed(1)}T` : `$${billions}B`)
