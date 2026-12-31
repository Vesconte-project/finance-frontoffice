import { expect, test } from '@playwright/test'
import { heightOf } from './fixtures/late-room'

test('what came late is measured by itself, never by the place that was kept for it', async ({ page }) => {
  const panel = (height: number, busy = false) => `<section data-instrument-panel ${busy ? 'aria-busy="true"' : ''}><div style="height: ${height}px"></div></section>`
  const block = (inside: string) => `<div data-research-chapter="late"><div style="display: grid"><div style="grid-area: 1 / 1; visibility: hidden" aria-hidden="true">${panel(400)}</div><div style="display: contents"><style>section { grid-area: 1 / 1 }</style>${inside}</div></div></div>`
  await page.setContent(block(panel(20, true)))
  expect(await heightOf(page, 'late', true)).toBe(400)
  await page.setContent(block(panel(250)))
  expect(await heightOf(page, 'late', false)).toBe(250)
})
