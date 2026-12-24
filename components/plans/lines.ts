import { FUNDAMENTALS_MEASURES } from '@/components/stocks/fundamentals/measures'

/**
 * Five lines of a company's statements, each in the colour its chapter has on the Fundamentals tab.
 * The tab has four colours for them: Operating margin and Cash are both green there too, and are
 * told apart by their chapter. Where the tab draws what a company holds on its last day, debt and
 * cash, it marks them with a square, so here those two carry a square for each year and the three
 * that run over the year carry a dot.
 */
export const PLAN_LINES = [
  { key: 'revenue', label: 'Revenue', tone: FUNDAMENTALS_MEASURES.revenue, mark: 'dot' },
  { key: 'margin', label: 'Operating margin', tone: FUNDAMENTALS_MEASURES.margin, mark: 'dot' },
  // The debt side of the cash and debt chart (CashDebtChart.module.css).
  { key: 'debt', label: 'Debt', tone: 'color-mix(in srgb, var(--down) 90%, var(--bg))', mark: 'square' },
  { key: 'cash', label: 'Cash', tone: FUNDAMENTALS_MEASURES.cash, mark: 'square' },
  { key: 'dividends', label: 'Dividends', tone: FUNDAMENTALS_MEASURES.dividends, mark: 'dot' },
] as const
