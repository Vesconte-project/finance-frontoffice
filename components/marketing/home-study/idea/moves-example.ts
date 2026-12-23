/* Made-up figures and made-up ties, drawn under a visible "Example figures" label: how far each share moved over one
   month, in percent from where it started, one point a session. Before this goes live it has to read these companies' own
   closing prices and the five strongest ties each one has. Every company below names five others from the same list, so
   any name can become the question. */

export type Mover = 'nvidia' | 'amd' | 'broadcom' | 'tsmc' | 'micron' | 'cisco' | 'hp' | 'dell' | 'intel'

export const MOVERS: Readonly<Record<Mover, { name: string; ticker: string; path: readonly number[]; ties: readonly Mover[] }>> = {
  dell: {
    name: 'Dell',
    ticker: 'DELL',
    path: [0, -0.2, -1, -1, -0.8, -0.3, 0, -0.2, -0.4, 0.5, 1, 1.8, 2.8, 2.6, 2.9, 3.2, 3.6, 4, 4.2, 4.4, 3.9, 4],
    ties: ['hp', 'micron', 'nvidia', 'cisco', 'broadcom'],
  },
  intel: {
    name: 'Intel',
    ticker: 'INTC',
    path: [0, -0.3, -0.1, -0.3, 0.2, 0.6, 0.8, 1.1, 1.3, 1.1, 1.1, 1.1, 1.5, 1.6, 2, 1.6, 2.1, 1.9, 1.7, 1.8, 1.7, 2],
    ties: ['amd', 'micron', 'hp', 'dell', 'tsmc'],
  },
  hp: {
    name: 'HP',
    ticker: 'HPQ',
    path: [0, 0.1, 0.4, 0.2, 0.4, -0.5, -1.1, -0.8, -1, -0.9, -0.8, -0.2, 0.2, 0.6, 0.5, 0.3, -0.1, -0.4, -0.8, -1, -1.1, -1],
    ties: ['dell', 'intel', 'cisco', 'micron', 'broadcom'],
  },
  cisco: {
    name: 'Cisco',
    ticker: 'CSCO',
    path: [0, -0.5, -0.7, -0.5, -0.6, -1.3, -1.1, -0.9, -0.3, -0.7, -1.2, -1.6, -1, -0.4, -1, -1.1, -1.2, -1.8, -1.8, -2.2, -2.2, -2],
    ties: ['broadcom', 'hp', 'dell', 'intel', 'nvidia'],
  },
  micron: {
    name: 'Micron',
    ticker: 'MU',
    path: [0, 0.8, -0.3, -0.7, -1.5, -1.6, -1.1, 0.3, -1.1, -2, -2.1, -0.9, -0.4, -1.1, -1.5, -1.3, -1.8, -2.7, -2.4, -2.5, -2.7, -3],
    ties: ['nvidia', 'dell', 'amd', 'intel', 'hp'],
  },
  tsmc: {
    name: 'TSMC',
    ticker: 'TSM',
    path: [0, 0, -0.2, -0.9, -0.6, -1.2, -1.7, -1.7, -1.7, -2.4, -3.4, -2.8, -1.9, -1.7, -3.2, -2.6, -3, -3.8, -4.1, -4.1, -4.9, -5],
    ties: ['nvidia', 'broadcom', 'amd', 'micron', 'intel'],
  },
  broadcom: {
    name: 'Broadcom',
    ticker: 'AVGO',
    path: [0, 0.7, -0.2, -1, -1.1, -2.6, -3.4, -2.8, -3.6, -4, -4.9, -4, -3.1, -3.2, -4.9, -4.1, -4.6, -6.4, -5.9, -6.6, -6.5, -7],
    ties: ['nvidia', 'tsmc', 'amd', 'cisco', 'micron'],
  },
  nvidia: {
    name: 'Nvidia',
    ticker: 'NVDA',
    path: [0, 0.1, 0.4, 0.4, 0.4, -0.7, -2.2, -1.5, -2.3, -3.4, -6.1, -4.6, -3.8, -4.3, -5.8, -5.6, -6.4, -7.2, -7, -7.9, -8.1, -9],
    ties: ['broadcom', 'tsmc', 'amd', 'micron', 'dell'],
  },
  amd: {
    name: 'AMD',
    ticker: 'AMD',
    path: [0, -0.7, -0.7, -1.7, -2.4, -3.9, -5.6, -5.6, -7.3, -9, -10.3, -9.4, -8.5, -9, -10.2, -9.5, -10.2, -10.9, -10.4, -11.7, -11.9, -12],
    ties: ['nvidia', 'broadcom', 'tsmc', 'micron', 'intel'],
  },
}

/** The middle one of every company covered: half did better, half did worse. */
export const TYPICAL: readonly number[] = [0, 0, -0.1, -0.2, 0.1, 0.1, 0, 0.1, -0.1, 0.2, 0.1, 0.2, 0.3, 0.2, 0.2, 0.4, 0.5, 0.6, 0.8, 0.9, 1, 1]

export const last = (path: readonly number[]) => path[path.length - 1]

const direction = (change: number) => (change < 0 ? 'fell' : 'rose')
const moved = (change: number) => `${direction(change)} ${Math.abs(change)}%`

/** By how many of the five went the same way. */
const ALONE = ['yes', 'almost', 'partly', 'no', 'no', 'no'] as const
const COUNT = ['None of the five', 'Only one of the five', 'Two of the five', 'Three of the five', 'Four of the five', 'All five'] as const

/**
 * What the month says about one company: the answer, then the count behind it. When the typical company went the same way,
 * so did at least half of all companies, and the most that can be said is that it was alone among its five.
 */
export function answerFor(id: Mover): { answer: string; reading: string } {
  const { name, path, ties } = MOVERS[id]
  const change = last(path)
  const sameWay = (other: readonly number[]) => Math.sign(last(other)) === Math.sign(change)
  const same = ties.filter((tie) => sameWay(MOVERS[tie].path)).length
  const alone = ALONE[same]
  return {
    answer: alone === 'no' ? 'No.' : sameWay(TYPICAL) ? `Among its five, ${alone}.` : `${alone[0].toUpperCase()}${alone.slice(1)}.`,
    reading: [
      `${name} ${moved(change)} in a month.`,
      `${COUNT[same]} companies it moves with most ${direction(change)}${same ? ' too' : ''}.`,
      `The typical company ${moved(last(TYPICAL))}.`,
    ].join(' '),
  }
}
