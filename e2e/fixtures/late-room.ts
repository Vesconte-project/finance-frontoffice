import { expect, type Page } from '@playwright/test'

/** How tall the first panel of a chapter is, once it stands: the room kept while it is read (`waits`), or what came. */
export async function heightOf(page: Page, id: string, waits: boolean): Promise<number> {
  let height = 0
  await expect.poll(async () => {
    // One step, because what is waited for can come between two. The styles are here before the fonts.
    height = await page.evaluate(([chapter, state]) => document.fonts.status === 'loaded' ? document.querySelector(`[data-research-chapter="${chapter}"] ${state}`)?.getBoundingClientRect().height ?? 0 : 0, [id, waits ? '[data-instrument-panel][aria-busy="true"]' : '[data-instrument-panel]:not([aria-busy])']).catch(() => 0)
    return height
  }, { intervals: [50] }).toBeGreaterThan(100)
  return height
}
