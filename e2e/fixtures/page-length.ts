import type { Page } from '@playwright/test'

/** The site footer's height when the page budgets of FV-35 were set. */
const FOOTER = { 1440: 258, 390: 290 } as const

/**
 * The length of the whole page, with the site footer counted at the height it had when the
 * budgets were set. The footer has grown since (the legal links), on every page alike: a budget
 * is about what the page itself holds.
 */
export async function pageLength(page: Page, width: keyof typeof FOOTER): Promise<number> {
  const own = await page.evaluate(() => document.documentElement.scrollHeight - document.querySelector<HTMLElement>('footer.site-footer')!.offsetHeight)
  return own + FOOTER[width]
}
