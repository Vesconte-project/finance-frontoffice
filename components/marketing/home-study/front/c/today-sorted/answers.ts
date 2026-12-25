import type { Reading } from './past'

export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Today'] as const
export type Weekday = (typeof DAYS)[number]

/** The site's own rule: in from 55% sure, out under 50%, and between the two the answer of the day before stays. */
export const ENTER = 55
export const LEAVE = 50

/**
 * An example: invented companies on five days. `read` is what the model reads of each on each day (past.ts), `says` what it
 * answers to that, to a hundredth; `held` is its answer before them.
 */
const COMPANIES: readonly { name: string; kind: string; held: boolean; says: readonly number[]; read: readonly Reading[] }[] = [
  { name: 'Eastvane', kind: 'Software', held: true, says: [59.26, 57.02, 58.23, 58.23, 61.36], read: [[18, 26, 32], [12, 26, 32], [18, 31, 32], [18, 31, 32], [27, 31, 32]] },
  { name: 'Abernale', kind: 'Foods', held: false, says: [51.43, 51.56, 51.43, 53.15, 57.39], read: [[-1, 26, 210], [-1, 26, 350], [-1, 26, 210], [-1, 22, 210], [2, 26, 210]] },
  { name: 'Harrowdene', kind: 'Health', held: false, says: [53.15, 54.35, 56.74, 56.74, 56.2], read: [[-1, 22, 210], [-1, 18, 130], [-1, 18, 210], [-1, 18, 210], [-5, 15, 210]] },
  { name: 'Inverlock', kind: 'Orchards', held: false, says: [50.37, 52.27, 53.07, 54.35, 55.48], read: [[-11, 12, 80], [-11, 12, 50], [-11, 12, 130], [-1, 18, 130], [2, 18, 80]] },
  { name: 'Kestrelholm', kind: 'Energy', held: true, says: [56.22, 56.22, 49.17, 51.04, 53.01], read: [[27, 38, 20], [27, 38, 20], [12, 38, 20], [12, 31, 20], [12, 26, 20]] },
  { name: 'Lindqvale', kind: 'Insurance', held: false, says: [50.02, 49.21, 50.02, 49.21, 47.83], read: [[6, 46, 210], [2, 46, 210], [6, 46, 210], [2, 46, 210], [2, 38, 130]] },
  { name: 'Brindlow', kind: 'Rail', held: true, says: [55.21, 55.21, 57.02, 56.31, 46.71], read: [[12, 31, 32], [12, 31, 32], [12, 26, 32], [18, 26, 20], [6, 26, 11]] },
  { name: 'Corvanda', kind: 'Glass', held: false, says: [46.29, 44.72, 47.1, 46.29, 43.96], read: [[18, 60, 32], [18, 60, 20], [27, 60, 20], [18, 60, 32], [6, 60, 50]] },
]

export type Answer = {
  name: string
  kind: string
  says: number
  sure: number
  is: boolean
  new: boolean
  read: Reading
  /** its place among all, from the top, and among those with the same answer */
  at: number
  seat: number
}

/** The answers of each day, always in the same order; `at` says where each stands: those that are in first, then by how sure. */
export const ANSWERS: readonly (readonly Answer[])[] = DAYS.map((_, day) => {
  const answers = COMPANIES.map(({ name, kind, held, says, read }) => {
    const states = says.reduce<boolean[]>((all, now) => [...all, now >= ENTER || (now >= LEAVE && (all.at(-1) ?? held))], [])
    return { name, kind, says: says[day], sure: Math.round(says[day]), is: states[day], new: states[day] !== (states[day - 1] ?? held), read: read[day] }
  })
  const order = [...answers].sort((a, b) => Number(b.is) - Number(a.is) || b.says - a.says)
  const inside = answers.filter(({ is }) => is).length
  return answers.map((answer) => { const at = order.indexOf(answer); return { ...answer, at, seat: answer.is ? at : at - inside } })
})
