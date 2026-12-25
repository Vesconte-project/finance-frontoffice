/** The sentence of a new thesis (/lab/new) with what each of its phrases can be, in the words of that page. */
type Option = { name: string; phrase: string; hint: string; rail: string }

export const CHOICES = {
  does: {
    step: 0,
    title: 'What you expect',
    options: [
      { name: 'Outperform', phrase: 'beat', hint: 'Finish ahead of something you choose, after costs.', rail: 'Beat a benchmark' },
      { name: 'Go up', phrase: 'go up', hint: 'Simply rise over the period.', rail: 'Go up' },
      { name: 'Gain before loss', phrase: 'gain 5% before losing 3%', hint: 'Hit a target gain before a stop-loss.', rail: 'Gain before loss' },
    ],
  },
  universe: {
    step: 1,
    title: 'Which stocks',
    options: [
      { name: 'My list', phrase: 'my 8 stocks', hint: 'The stocks you follow.', rail: 'My list · 8' },
      { name: 'One stock', phrase: 'KO', hint: 'Any company, by its code.', rail: 'KO' },
      { name: 'A sector', phrase: 'technology · 24 stocks', hint: 'Every stock of one sector.', rail: 'Technology · 24' },
    ],
  },
  benchmark: {
    step: 2,
    title: 'Compared with',
    options: [
      { name: 'The market', phrase: 'SPY', hint: 'S&P 500 (SPY)', rail: '' },
      { name: 'Big tech', phrase: 'QQQ', hint: 'Nasdaq 100 (QQQ)', rail: '' },
      { name: 'The total market', phrase: 'VTI', hint: 'Total US market (VTI)', rail: '' },
      { name: 'Small caps', phrase: 'IWM', hint: 'Russell 2000 (IWM)', rail: '' },
      { name: 'Cash', phrase: 'cash', hint: 'No benchmark, just an absolute result', rail: '' },
    ],
  },
  horizon: {
    step: 2,
    title: 'Trading days ahead',
    options: [5, 10, 20].map((days) => ({ name: `${days} days`, phrase: `${days} trading days`, hint: 'How far ahead each answer looks.', rail: `${days} days` })),
  },
  features: {
    step: 3,
    title: 'Features',
    options: [
      { name: 'Momentum', phrase: 'momentum', hint: 'How far and how fast the price has moved.', rail: '6' },
      { name: 'Volatility', phrase: 'volatility', hint: 'How much the price swings.', rail: '4' },
      { name: 'Liquidity', phrase: 'liquidity', hint: 'How much of the stock is traded.', rail: '2' },
    ],
  },
  model: {
    step: 4,
    title: 'Model',
    options: [
      { name: 'Logistic regression', phrase: 'logistic-regression', hint: 'Weighs each feature and adds them up to a chance.', rail: 'Logistic' },
      { name: 'Ridge regression', phrase: 'ridge', hint: 'Weighs each feature and adds them up to a return.', rail: 'Ridge' },
      { name: 'Nearest neighbours', phrase: 'nearest-neighbours', hint: 'Follows what happened in the most similar past cases.', rail: 'Neighbours' },
      { name: 'Support vector', phrase: 'support-vector', hint: 'Draws the widest gap between hits and misses.', rail: 'Support vector' },
      { name: 'Random forest', phrase: 'random-forest', hint: 'Takes the vote of many decision trees.', rail: 'Forest' },
      { name: 'Gradient boosting', phrase: 'gradient-boosting', hint: 'Adds small trees, each fixing the last ones’ mistakes.', rail: 'Boosting' },
    ],
  },
  sure: {
    step: 5,
    title: 'Buy at',
    options: [[50, 45], [55, 50], [60, 55]].map(([enter, leave]) => ({ name: `${enter}%`, phrase: `${enter}% sure`, hint: 'Enters when at least this sure.', rail: `In ${enter}% · out ${leave}%` })),
  },
  costs: {
    step: 6,
    title: 'Trading cost and slippage',
    options: [1, 5, 10].map((cost) => ({ name: `${cost} + 2 bps`, phrase: `${cost} + 2 bps`, hint: 'Each buy and sell. 1 bps is 0.01%.', rail: `${cost} + 2 bps` })),
  },
} satisfies Record<string, { step: number; title: string; options: Option[] }>

export type Slot = keyof typeof CHOICES
/** One option for each phrase, but as many families of features as the reader wants. */
export type Thesis = Record<Exclude<Slot, 'features'>, number> & { features: number[] }

export const FIRST: Thesis = { does: 0, universe: 0, benchmark: 0, horizon: 1, features: [0, 1, 2], model: 5, sure: 1, costs: 1 }

export const optionsOf = (slot: Slot): Option[] => CHOICES[slot].options

export function phraseOf(thesis: Thesis, slot: Slot) {
  if (slot !== 'features') return optionsOf(slot)[thesis[slot]].phrase
  const names = thesis.features.map((at) => CHOICES.features.options[at].phrase)
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]
}

/** The seven steps of the page, each with the phrase it opens and what it says once that is chosen. Two features are always read. */
export const STEPS: { name: string; opens: Slot; says: (thesis: Thesis) => string }[] = [
  { name: 'Job', opens: 'does', says: ({ does }) => optionsOf('does')[does].rail },
  { name: 'Stocks', opens: 'universe', says: ({ universe }) => optionsOf('universe')[universe].rail },
  { name: 'Target', opens: 'horizon', says: ({ horizon }) => optionsOf('horizon')[horizon].rail },
  { name: 'Features', opens: 'features', says: ({ features }) => `${features.reduce((sum, at) => sum + Number(optionsOf('features')[at].rail), 2)} features` },
  { name: 'Model', opens: 'model', says: ({ model }) => optionsOf('model')[model].rail },
  { name: 'Rules', opens: 'sure', says: ({ sure }) => optionsOf('sure')[sure].rail },
  { name: 'Review', opens: 'costs', says: ({ costs }) => optionsOf('costs')[costs].rail },
]

/** The sentence, its phrases by their slot, a mark kept to the phrase it follows. Only what is compared needs something to be compared with. */
export const sentence = ({ does }: Thesis): (string | { slot: Slot; mark?: string })[] => [
  'Will ', { slot: 'universe' }, ' ', { slot: 'does' }, ...(does === 0 ? [' ', { slot: 'benchmark' } as const] : []), ' over ', { slot: 'horizon', mark: '?' }, ' A ', { slot: 'model' },
  ' model reads ', { slot: 'features' }, ' features, buys at ', { slot: 'sure' }, ' and pays ', { slot: 'costs', mark: '.' },
]
