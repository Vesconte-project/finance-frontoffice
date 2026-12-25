export type Day = 'Yesterday' | 'Today'

type Call = { sure: number; in: boolean }

/**
 * An example: invented companies and an invented model, on two days that follow each other. It is in from 55% sure and out
 * under 50%; between the two it stays as it was the day before.
 */
export const CALLS: readonly { name: string; Yesterday: Call; Today: Call }[] = [
  { name: 'Eastvane Software', Yesterday: { sure: 58, in: true }, Today: { sure: 61, in: true } },
  { name: 'Abernale Foods', Yesterday: { sure: 53, in: false }, Today: { sure: 57, in: true } },
  { name: 'Inverlock Orchards', Yesterday: { sure: 54, in: false }, Today: { sure: 55, in: true } },
  { name: 'Kestrelholm Energy', Yesterday: { sure: 51, in: false }, Today: { sure: 53, in: false } },
  { name: 'Harrowdene Health', Yesterday: { sure: 56, in: true }, Today: { sure: 52, in: true } },
  { name: 'Lindqvale Insurance', Yesterday: { sure: 49, in: false }, Today: { sure: 48, in: false } },
  { name: 'Brindlow Rail', Yesterday: { sure: 52, in: true }, Today: { sure: 47, in: false } },
  { name: 'Corvanda Glass', Yesterday: { sure: 46, in: false }, Today: { sure: 44, in: false } },
]
