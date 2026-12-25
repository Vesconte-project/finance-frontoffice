/**
 * An example of a day: a made-up model, made-up companies and made-up readings, marked "Example" where they are shown.
 * The rule is the site's own: in from 55% sure, out under 50%, and between the two the answer of the day before stays.
 */
export const IN = 55
export const OUT = 50

type Stock = { symbol: string; name: string; sure: readonly [yesterday: number, today: number]; is: readonly [yesterday: boolean, today: boolean] }

export const STOCKS: readonly Stock[] = [
  { symbol: 'QESS', name: 'Eastvane Software', sure: [58, 61], is: [true, true] },
  { symbol: 'QAEF', name: 'Abernale Foods', sure: [53, 57], is: [false, true] },
  { symbol: 'QHOH', name: 'Harrowdene Health', sure: [56, 52], is: [true, true] },
  { symbol: 'QKRE', name: 'Kestrelholm Energy', sure: [51, 53], is: [false, false] },
  { symbol: 'QBIR', name: 'Brindlow Rail', sure: [52, 47], is: [true, false] },
  { symbol: 'QCAG', name: 'Corvanda Glass', sure: [46, 44], is: [false, false] },
]
