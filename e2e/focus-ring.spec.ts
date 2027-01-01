import { expect, test, type Page } from '@playwright/test'

/** The ring of what has the focus: a component that draws its own keeps it, and one that only takes the outline away does not lose the site's. */

/** The outline of the first link of the footer with one more rule for it, in a style sheet before or after all others. */
async function ringWith(page: Page, place: 'first' | 'last', rule: string) {
  return page.evaluate(([place, rule]) => {
    const link = document.querySelector<HTMLElement>('footer a[href]')!, style = document.createElement('style')
    link.classList.add('own')
    style.textContent = rule
    if (place === 'first') document.head.prepend(style)
    else document.head.append(style)
    link.focus({ preventScroll: true, focusVisible: true } as FocusOptions)
    const { outlineStyle, outlineOffset } = getComputedStyle(link)
    link.blur()
    style.remove()
    return outlineStyle === 'none' ? 'none' : outlineOffset
  }, [place, rule] as const)
}

test('the ring a component draws for itself wins wherever its file comes, and a plain outline: none never does', async ({ page }) => {
  await page.goto('/faq')
  for (const place of ['first', 'last'] as const) {
    expect(await ringWith(page, place, '.unused { color: red }'), 'the ring of the site').toBe('2px')
    expect(await ringWith(page, place, '.own:focus-visible { outline-offset: -3px }'), `its own, ${place}`).toBe('-3px')
    expect(await ringWith(page, place, '.own { outline: none }'), `none, ${place}`).toBe('2px')
  }
})

test('the weight a component gives its own title wins wherever its file comes', async ({ page }) => {
  await page.goto('/faq')
  for (const place of ['first', 'last'] as const) {
    const weights = await page.evaluate((place) => {
      const title = document.querySelector<HTMLElement>('h1')!, style = document.createElement('style'), usual = getComputedStyle(title).fontWeight
      title.classList.add('own')
      style.textContent = '.own { font-weight: 400 }'
      if (place === 'first') document.head.prepend(style)
      else document.head.append(style)
      const own = getComputedStyle(title).fontWeight
      style.remove()
      return [usual, own]
    }, place)
    expect(weights, place).toEqual(['500', '400'])
  }
})
