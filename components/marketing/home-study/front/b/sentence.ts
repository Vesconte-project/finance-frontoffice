/** The words and the choices of the site's own thesis page (/lab/new): each part of the sentence and what it may be. */
export type Option = { key: string; says: string; name: string; hint: string }
export type Slot = 'does' | 'benchmark' | 'days' | 'model' | 'features' | 'sure' | 'costs'

export const PARTS: Readonly<Record<Slot, { title: string; options: readonly Option[] }>> = {
  does: {
    title: 'What you expect',
    options: [
      { key: 'beat', says: 'beat', name: 'outperform', hint: 'Finish ahead of something you choose, after costs.' },
      { key: 'rise', says: 'go up', name: 'go up', hint: 'Simply rise over the period.' },
      { key: 'fall', says: 'fall less than', name: 'fall less than', hint: 'Lose less when prices drop.' },
      { key: 'gain', says: 'gain 5% before losing 3%', name: 'reach a gain before a loss', hint: 'Hit a target gain before a stop-loss.' },
    ],
  },
  benchmark: {
    title: 'Compared with',
    options: [
      { key: 'SPY', says: 'SPY', name: 'the market', hint: 'S&P 500 (SPY)' },
      { key: 'QQQ', says: 'QQQ', name: 'big tech', hint: 'Nasdaq 100 (QQQ)' },
      { key: 'VTI', says: 'VTI', name: 'the total market', hint: 'Total US market (VTI)' },
      { key: 'IWM', says: 'IWM', name: 'small caps', hint: 'Russell 2000 (IWM)' },
    ],
  },
  days: {
    title: 'Trading days ahead',
    options: [5, 10, 21, 63].map((days) => ({ key: String(days), says: `${days} trading days`, name: `${days} days`, hint: { 5: 'A week', 10: 'Two weeks', 21: 'A month', 63: 'Three months' }[days] ?? '' })),
  },
  model: {
    title: 'Model',
    options: [
      { key: 'gbm', says: 'gradient-boosting', name: 'Gradient boosting', hint: 'Adds small trees, each fixing the last ones’ mistakes.' },
      { key: 'forest', says: 'random-forest', name: 'Random forest', hint: 'Takes the vote of many decision trees.' },
      { key: 'knn', says: 'nearest-neighbours', name: 'Nearest neighbours', hint: 'Follows what happened in the most similar past cases.' },
      { key: 'logit', says: 'logistic-regression', name: 'Logistic regression', hint: 'Weighs each feature and adds them up to a chance.' },
    ],
  },
  features: {
    title: 'Features',
    options: [
      { key: 'three', says: 'momentum, volatility and liquidity', name: 'All three', hint: 'How prices move, swing and trade.' },
      { key: 'momentum', says: 'momentum', name: 'Momentum', hint: 'How far and how fast the price has moved.' },
      { key: 'volatility', says: 'volatility', name: 'Volatility', hint: 'How much the price swings.' },
      { key: 'liquidity', says: 'liquidity', name: 'Liquidity', hint: 'How much of it is traded.' },
    ],
  },
  sure: {
    title: 'Buy at',
    options: [50, 55, 60, 65].map((sure) => ({ key: String(sure), says: `${sure}% sure`, name: `${sure}%`, hint: 'Enters when at least this sure.' })),
  },
  costs: {
    title: 'Trading cost and slippage',
    options: [[1, 0], [5, 2], [10, 5]].map(([cost, slip]) => ({ key: String(cost), says: `${cost} + ${slip} bps`, name: `${cost} + ${slip} bps`, hint: `${((cost + slip) / 100).toFixed(2)}% of each trade` })),
  },
}

export const FIRST: Readonly<Record<Slot, string>> = { does: 'beat', benchmark: 'SPY', days: '10', model: 'gbm', features: 'three', sure: '55', costs: '5' }

/** How the sentence names the stocks: as the page does. */
export const stocks = (codes: readonly string[]) => (codes.length === 0 ? 'my stocks' : codes.length < 4 ? codes.join(', ') : `my ${codes.length} stocks`)
