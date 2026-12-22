import { PICK_READING_CONTENT } from '@/lib/picks-content'

/** Ten invented companies over one week. No company here exists and nothing about them was read anywhere. */
export type WeekCompany = {
  name: string
  /** Place among the ranked companies. */
  rank: number
  /** Scores in the long-term ranking's three measures. */
  parts: readonly [number, number, number]
  /** Index of the day, Monday first. */
  day: number
  event: 'Results' | 'Dividend'
}

export const MEASURES = PICK_READING_CONTENT.longTerm.measures
const WEIGHTS = MEASURES.map((measure) => Number.parseFloat(measure.weight ?? '0') / 100)

export const WEEK_DAYS = ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18'] as const
export const RANKED = 575

const companies: readonly WeekCompany[] = [
  { name: 'Tamar Shipping', rank: 4, parts: [84, 97, 90], day: 2, event: 'Results' },
  { name: 'Harrow Insurance', rank: 19, parts: [96, 71, 91], day: 0, event: 'Dividend' },
  { name: 'Alder Rail', rank: 47, parts: [72, 88, 86], day: 3, event: 'Results' },
  { name: 'Brightwell Health', rank: 88, parts: [91, 52, 86], day: 0, event: 'Results' },
  { name: 'Copperline Energy', rank: 131, parts: [58, 94, 60], day: 1, event: 'Results' },
  { name: 'Northgate Foods', rank: 190, parts: [83, 61, 38], day: 2, event: 'Results' },
  { name: 'Meridian Glass', rank: 262, parts: [41, 57, 83], day: 3, event: 'Results' },
  { name: 'Kestrel Air', rank: 341, parts: [67, 29, 52], day: 4, event: 'Results' },
  { name: 'Lindqvist Paper', rank: 430, parts: [22, 68, 34], day: 1, event: 'Dividend' },
  { name: 'Halden Water', rank: 522, parts: [36, 20, 38], day: 2, event: 'Results' },
]

/** In ranking order; the score is the measures at the ranking's own weights. */
export const COMPANIES = companies.map((company) => ({
  ...company,
  score: Math.round(company.parts.reduce((sum, part, index) => sum + part * WEIGHTS[index], 0)),
}))

const pair = (left: string, right: string, value: number) => ({
  left: COMPANIES.findIndex((company) => company.name === left),
  right: COMPANIES.findIndex((company) => company.name === right),
  value,
})

/** How closely two companies move, from 0 to 1. */
export const TIES = [
  pair('Tamar Shipping', 'Alder Rail', 0.64),
  pair('Tamar Shipping', 'Copperline Energy', 0.58),
  pair('Tamar Shipping', 'Kestrel Air', 0.41),
  pair('Kestrel Air', 'Copperline Energy', 0.49),
  pair('Alder Rail', 'Meridian Glass', 0.52),
  pair('Meridian Glass', 'Lindqvist Paper', 0.55),
  pair('Alder Rail', 'Lindqvist Paper', 0.37),
  pair('Lindqvist Paper', 'Halden Water', 0.34),
  pair('Halden Water', 'Northgate Foods', 0.47),
  pair('Northgate Foods', 'Brightwell Health', 0.44),
  pair('Brightwell Health', 'Harrow Insurance', 0.36),
  pair('Halden Water', 'Harrow Insurance', 0.39),
] as const

const indexes = COMPANIES.map((_, index) => index)
const TOGETHER = ['Kestrel Air', 'Copperline Energy', 'Tamar Shipping', 'Alder Rail', 'Meridian Glass', 'Lindqvist Paper', 'Halden Water', 'Northgate Foods', 'Brightwell Health', 'Harrow Insurance']

/** The same ten companies in the order of each page: by score, by day, by who moves with whom. */
export const ORDERS = {
  Ranking: indexes,
  Calendar: [...indexes].sort((left, right) => COMPANIES[left].day - COMPANIES[right].day || left - right),
  Relationships: TOGETHER.map((name) => COMPANIES.findIndex((company) => company.name === name)),
} as const

export type Order = keyof typeof ORDERS

export function tiesOf(index: number) {
  return TIES.flatMap((tie) => tie.left === index ? [{ other: tie.right, value: tie.value }] : tie.right === index ? [{ other: tie.left, value: tie.value }] : [])
    .sort((left, right) => right.value - left.value)
}
