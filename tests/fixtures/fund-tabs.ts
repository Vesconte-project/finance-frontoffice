import type { FundSimilar } from '../../lib/instruments/fund'

/** The part of an invented fund's page whose figures nobody sends yet, small, so what draws it stays whole until somebody does. */

/** For the part on costs. */
export const SIMILAR: FundSimilar = {
  measures: [{ key: 'cost', label: 'Yearly cost', unit: { kind: 'percent', decimals: 2 }, from: 0, to: 0.4 }, { key: 'size', label: 'Size', unit: { kind: 'money-compact', currency: 'USD' }, from: 0, to: 9e10 }],
  own: { key: 'own', name: 'Qa Fund', code: 'QAOWN', values: [0.14, 4e10] }, others: [{ key: 'a', name: 'Qa Global Shares', values: [0.2, 9e10] }, { key: 'b', name: 'Qa World Leaders', values: [0.35, null] }, { key: 'c', name: 'Qa Third', values: [0.3, 1e10] }], shown: 2,
}
