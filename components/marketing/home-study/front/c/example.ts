import type { Sure } from './sure'

/** The words are the lab's own (/lab/new): the phrase in the sentence, the name in the list and its hint. */
export type Choice<T extends string = string> = { key: T; says: string; name: string; hint?: string }

export const JOBS = [
  { key: 'beat', says: 'beat', name: 'outperform', hint: 'Finish ahead of something you choose, after costs.' },
  { key: 'rise', says: 'go up', name: 'go up', hint: 'Simply rise over the period.' },
] as const satisfies readonly Choice[]

export const AGAINST = [
  { key: 'SPY', says: 'SPY', name: 'the market', hint: 'S&P 500 (SPY)' },
  { key: 'QQQ', says: 'QQQ', name: 'big tech', hint: 'Nasdaq 100 (QQQ)' },
  { key: 'VTI', says: 'VTI', name: 'the total market', hint: 'Total US market (VTI)' },
  { key: 'IWM', says: 'IWM', name: 'small caps', hint: 'Russell 2000 (IWM)' },
] as const satisfies readonly Choice[]

export const DAYS = [
  { key: '5', says: '5 trading days', name: '5 days' },
  { key: '10', says: '10 trading days', name: '10 days' },
  { key: '20', says: '20 trading days', name: '20 days' },
] as const satisfies readonly Choice[]

export const MODELS = [
  { key: 'gradient-boosting', says: 'gradient-boosting', name: 'Gradient boosting', hint: 'Adds small trees, each fixing the last ones’ mistakes.' },
  { key: 'random-forest', says: 'random-forest', name: 'Random forest', hint: 'Takes the vote of many decision trees.' },
  { key: 'nearest-neighbours', says: 'nearest-neighbours', name: 'Nearest neighbours', hint: 'Follows what happened in the most similar past cases.' },
  { key: 'logistic-regression', says: 'logistic-regression', name: 'Logistic regression', hint: 'Weighs each feature and adds them up to a chance.' },
] as const satisfies readonly Choice[]

export const SURES = [
  { key: '50', says: '50% sure', name: '50%' },
  { key: '55', says: '55% sure', name: '55%' },
  { key: '60', says: '60% sure', name: '60%' },
] as const satisfies readonly Choice<`${Sure}`>[]

export const CHOICES = { job: JOBS, against: AGAINST, days: DAYS, model: MODELS, sure: SURES }
export type Slot = keyof typeof CHOICES
export type Thesis = Record<Slot, string>
export const FIRST: Thesis = { job: 'beat', against: 'SPY', days: '10', model: 'gradient-boosting', sure: '55' }

export const TITLES: Record<Slot, string> = {
  job: 'What you expect',
  against: 'Compared with',
  days: 'Trading days ahead',
  model: 'Model',
  sure: 'Enters when at least this sure',
}

const YEARS = 10
export const FROM = 2016

/** The run of the page's own thesis: ahead in six years of ten, and behind in the others. Made up, as is every other. */
const OWN = [2.4, -3.1, 1.6, 6.8, -2.2, 4.9, -5.3, 1.2, -0.9, 3.6]

/** A row of numbers that is the same for the same words, on the server too. */
function dice(words: string) {
  let a = 2166136261
  for (const letter of words) a = Math.imul(a ^ letter.charCodeAt(0), 16777619)
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const tenth = (value: number) => Math.round(value * 10) / 10

export type Run = {
  /** Points ahead of the benchmark in each year, after costs; below nothing is behind. */
  years: number[]
  /** The same as an average year. */
  mean: number
  ahead: number
  worst: number
  gaining: number
  /** Points ahead since the beginning, month by month. */
  path: number[]
}

/** An invented result for a thesis. It is about nothing: another thesis has another, and as many are behind as ahead. */
export function runOf(thesis: Thesis): Run {
  const words = (Object.keys(FIRST) as Slot[]).map((slot) => thesis[slot]).join()
  const own = words === (Object.keys(FIRST) as Slot[]).map((slot) => FIRST[slot]).join()
  const next = dice(words)
  const bell = () => next() + next() + next() + next() - 2
  const tilt = (next() - 0.56) * 4.4
  const years = own ? OWN : Array.from({ length: YEARS }, () => tenth(tilt + bell() * 5.2))
  const mean = tenth(years.reduce((sum, year) => sum + year, 0) / YEARS)
  const path = [0]
  for (const year of years) {
    const from = path[path.length - 1]
    // Twelve months that wander and arrive at the year's own number.
    const steps = Array.from({ length: 12 }, () => bell() * 1.5)
    const off = (year - steps.reduce((sum, step) => sum + step, 0)) / 12
    let at = from
    for (const step of steps) path.push((at += step + off))
    path[path.length - 1] = tenth(from + year)
  }
  return { years, mean, ahead: years.filter((year) => year > 0).length, worst: own ? 27 : 19 + Math.round(next() * 15), gaining: own ? 53 : 49 + Math.round(next() * 5), path }
}

export const signed = (value: number) => `${value < 0 ? '−' : '+'}${Math.abs(value).toFixed(1)}`
