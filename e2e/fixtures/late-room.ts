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

/**
 * Where each chapter begins, in one look at the page: React can take a place away between finding it and measuring it. Looked at while
 * something is on its way (`waits`, in the chapter `within` or on the whole page), or when nothing is.
 */
export async function topsOf(page: Page, ids: readonly string[], waits: boolean, within?: string): Promise<number[]> {
  const seen = await page.waitForFunction(({ ids, waits, within }) => {
    const drawn = (selector: string) => [...document.querySelectorAll(selector)].filter((one) => one.getClientRects().length > 0)
    const places = ids.flatMap((id) => drawn(`[data-research-chapter="${id}"]`).slice(0, 1).map((one) => one.getBoundingClientRect().y))
    const busy = drawn(`${within ? `[data-research-chapter="${within}"] ` : ''}[aria-busy="true"]`).length > 0
    return document.fonts.status === 'loaded' && busy === waits && places.length === ids.length && places
  }, { ids, waits, within })
  return await seen.jsonValue() as number[]
}

/**
 * How long the address of a chosen view may take: it changes once the view is drawn. On a machine with three times its load it took 3 to
 * 5 s, and 8 to 12 s with a picture behind the page that took every frame from it.
 */
export const DRAWN = { waitUntil: 'commit', timeout: 7_500 } as const
