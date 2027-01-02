import type { Page } from '@playwright/test'

const BASE = process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:3100'

/** The tests of the examples, by what they answer. */
export const TEST = {
  link: 'c8ecc22c-9bba-5e8f-b946-8a59de91b87a', secondTry: 'ce6be8e1-2547-5bcc-95e5-1c1d610f41b9', after: '6b542aac-a9bb-5c8d-b64e-941ce0befdfd', number: 'd818efb4-64c0-5377-9b11-05ad0173f204',
  apart: '3aec0bcd-85e0-593e-b6e0-73a9d5746a8d', yesNo: 'fe420129-1b3c-5d3f-b536-1ca20f04dc0c', several: 'f9dba28f-e982-5d84-ad5c-a03f5b659dbb', notHeld: '916d432e-2fc8-52fb-8730-3c10207fde0c',
  noRight: '3301b44b-3636-502b-945f-adf352c5fb54', cannot: '1b751c90-4c44-59d2-a025-d5b78d7bc858', oldRun: 'd16ab051-fff7-5da8-a5d0-1099026b51d8',
} as const
export const RUN = 'f962852e-f861-5eea-aab8-fc32ac1fe382'
export const QUESTION = '20e9196c-1533-5d97-9d8b-3acd2044f724'

/** What the examples answer from here on, with the page left open: a run that ends, a list that grows. */
export const openQuestionState = (page: Page, state: string): Promise<void> => page.context().addCookies([{ name: 'model_lab_preview', value: encodeURIComponent(state ? `question=${state}` : 'role=investor'), url: BASE }])

/** Opens a page of the Lab on the examples of the contract. `state` names the ones that take the place of the usual: `run.running,final-test.failed`. */
export async function openQuestion(page: Page, path: string, state = ''): Promise<void> {
  await page.route('**/api/analytics/event', (route) => route.fulfill({ status: 204 }))
  await page.context().addCookies([
    { name: 'model_lab_preview', value: encodeURIComponent(state ? `question=${state}` : 'role=investor'), url: BASE },
    ...(process.env.E2E_CLERK_PLACEHOLDER === '1' ? [{ name: '__clerk_db_jwt', value: 'dvb_placeholder', url: BASE }, { name: '__client_uat', value: '0', url: BASE }] : []),
  ])
  await page.goto(path)
}
