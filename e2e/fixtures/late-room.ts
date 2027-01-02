import { expect, type Page } from '@playwright/test'

/**
 * How tall the first panel of a chapter is, once it stands: the room kept while it is read (`waits`), or what came. A place that
 * is kept unseen (`InPlaceOf`) stays under what came, with a panel of its own, and stretches it: neither is measured.
 */
export async function heightOf(page: Page, id: string, waits: boolean): Promise<number> {
  let height = 0
  await expect.poll(async () => {
    // One step, because what is waited for can come between two. The styles are here before the fonts.
    height = await page.evaluate(({ id, waits }) => {
      const panel = [...document.querySelectorAll<HTMLElement>(`[data-research-chapter="${id}"] [data-instrument-panel]`)].find((one) => one.getClientRects().length > 0 && !one.closest('[aria-hidden="true"]'))
      if (document.fonts.status !== 'loaded' || !panel || panel.hasAttribute('aria-busy') !== waits) return 0
      if (waits) return panel.getBoundingClientRect().height
      const { alignSelf } = panel.style
      panel.style.alignSelf = 'start'
      const { height } = panel.getBoundingClientRect()
      panel.style.alignSelf = alignSelf
      return height
    }, { id, waits }).catch(() => 0)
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
