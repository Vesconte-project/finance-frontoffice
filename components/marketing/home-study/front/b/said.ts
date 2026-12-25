import type { Said } from './Words'

/** All that the page says itself, after the first screen. */
export const WORDS = {
  company: { title: 'Look inside a company', line: 'Fifteen years of sales, from its own reports.', to: { href: '/stocks/FCX', name: 'See its page' } },
  thesis: { title: 'Make your own model', line: 'Choose the stocks and say what you expect.', to: { href: '/lab/new', name: 'Start yours' } },
  run: { title: 'Test it first', line: 'On ten years of prices, beside the market.' },
  day: { title: 'An answer every day', line: 'In or out, for each stock.', to: { href: '/lab/models', name: 'See your models' } },
} as const satisfies Record<string, Said>
