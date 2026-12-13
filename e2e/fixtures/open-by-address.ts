import { expect, type Locator, type Page } from '@playwright/test'

/**
 * Opens a link's page by loading its address, not by clicking it. For tests about a page's own
 * states, not the journey to it.
 *
 * A Model Lab page prefetches its links as they come into view. On main 880fca1 one click
 * into a run (from its thesis page) coincided with that prefetch still in flight, and the run
 * page's slot stayed empty for 5 s: no skeleton, no content, no error, although the
 * navigation's own request came back in 69 ms. A re-run of the same commit passed (ENG-851).
 * Five earlier failures of these tests had the same signature (ENG-710, which holds the
 * product side: a reader could see the same blank page). Every test that opens a run to
 * check its states uses this. One journey keeps its click into a run, so that risk stays
 * visible: the thesis page's "Open the set" (model-lab-thesis.spec.ts). Clicks from the home
 * into a thesis, never seen failing, stay where tests make them (for example
 * model-lab-flow.spec.ts, the first test).
 */
export async function openByAddress(page: Page, link: Locator, address: RegExp) {
  const href = await link.getAttribute('href')
  expect(href).toMatch(address)
  await page.goto(href!)
}

export const RUN_ADDRESS = /^\/lab\/runs\/[0-9a-f-]{36}$/
export const THESIS_ADDRESS = /^\/lab\/theses\/[0-9a-f-]{36}$/
