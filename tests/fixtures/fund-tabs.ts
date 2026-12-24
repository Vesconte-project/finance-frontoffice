import type { FundExposure, FundIncome, FundSimilar } from '../../lib/instruments/fund'

/** The parts of an invented fund's page whose figures nobody sends yet, small, so what draws them stays whole until somebody does. */

const WEEKS = ['2026-12-04', '2026-12-11', '2026-12-18'], PERCENT = { kind: 'percent' } as const

export const EXPOSURE: FundExposure = {
  start: 'tech',
  paths: [{
    key: 'based', label: 'Based in', stages: [{ key: 'sector', name: 'Sector' }, { key: 'country', name: 'Country' }],
    nodes: [{ key: 'tech', name: 'Qa Technology', stage: 'sector', value: 60 }, { key: 'health', name: 'Qa Health', stage: 'sector', value: 40 }, { key: 'north', name: 'Qa Northland', stage: 'country', value: 70 }, { key: 'south', name: 'Qa Southland', stage: 'country', value: 30 }],
    flows: [{ path: ['tech', 'north'], value: 50 }, { path: ['tech', 'south'], value: 10 }, { path: ['health', 'north'], value: 20 }, { path: ['health', 'south'], value: 20 }],
  }],
  link: {
    weeks: WEEKS, own: [0.4, -1.1, 0.8], ownAxis: { label: 'Qa Fund', unit: PERCENT, signed: true }, windows: [{ key: '6M', label: '6 months', weeks: 2 }, { key: '1Y', label: '1 year', weeks: 3 }],
    factors: ['Oil', 'Gold'].map((name, order) => ({
      key: name.toLowerCase(), name: `Qa ${name}`, axis: { label: `Qa ${name}`, unit: PERCENT, signed: true }, moves: [1.2, -2, 0.3 + order], link: { '6M': 0.5, '1Y': 0.62 - order * 0.4 },
      through: { series: { key: name.toLowerCase(), label: 'Correlation', points: WEEKS.map((date, index) => ({ date, value: 0.5 + index * 0.06 })) }, range: WEEKS.map((date) => ({ date, low: 0.3, high: 0.8 })) },
    })),
  },
  currency: { USD: [{ key: 'plain', label: 'Not hedged', series: ['Local return', 'Currency'], columns: [{ key: '2025', label: '2025', values: [8, -2], total: 6 }, { key: '2026', label: '2026', values: [5, 1], total: 6 }] }] },
  traits: { own: { key: 'own', name: 'Qa Fund' }, others: [{ key: 'other', name: 'Qa Other Fund' }], strips: [{ key: 'size', label: 'Company size', ends: ['Small', 'Large'], spread: [20, 50, 30], middle: 0.5, middleText: '$20B', places: { own: { at: 0.8, text: '$90B' }, other: { at: 0.3, text: '$8B' } } }] },
}

const shareLine = [{ key: 'both', label: 'With payouts', points: [{ date: '2025-12-18', value: 100 }, { date: '2026-12-18', value: 109 }] }, { key: 'price', label: 'Price', points: [{ date: '2025-12-18', value: 100 }, { date: '2026-12-18', value: 106 }] }]
export const INCOME: FundIncome = {
  lead: { share: 2.4, year: 2025, ofPrice: 2.2 }, currency: 'USD', dividends: { share: 91, year: 2025 },
  yearly: [{ key: 'share', label: 'One share', unit: { kind: 'money', currency: 'USD' }, series: ['Mar', 'Sep'], columns: [{ key: '2024', label: '2024', values: [1, 1.1], total: 2.1, line: 2 }, { key: '2025', label: '2025', values: [1.1, 1.3], total: 2.4, line: 2.2 }], lineLabel: 'Of the price' }],
  capital: { series: shareLine, ranges: [{ key: '2007', from: '2025-12-18', changes: [{ series: 'both', value: 9, unit: 'percent', tone: 'price', period: 'in 1 year', basis: 'with payouts' }] }] },
  next: { today: '2026-12-18', quarters: [{ key: 'q4', label: 'Sep to Dec 2026', from: '2026-09-16', to: '2026-12-15', sources: [{ key: 'a', name: 'Qa Payer', cents: 30, date: '2026-10-05' }], running: [{ date: '2026-10-05', value: 30 }], gathered: 30, paid: { cents: 29, date: '2026-12-15' } }] },
}

/** For the part on costs. */
export const SIMILAR: FundSimilar = {
  measures: [{ key: 'cost', label: 'Yearly cost', unit: { kind: 'percent', decimals: 2 }, from: 0, to: 0.4 }, { key: 'size', label: 'Size', unit: { kind: 'money-compact', currency: 'USD' }, from: 0, to: 9e10 }],
  own: { key: 'own', name: 'Qa Fund', code: 'QAOWN', values: [0.14, 4e10] }, others: [{ key: 'a', name: 'Qa Global Shares', values: [0.2, 9e10] }, { key: 'b', name: 'Qa World Leaders', values: [0.35, null] }, { key: 'c', name: 'Qa Third', values: [0.3, 1e10] }], shown: 2,
}
