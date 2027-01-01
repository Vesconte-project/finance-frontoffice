import { expect, type Page } from '@playwright/test'
import { formatDay } from '../../lib/format-date'

/*
 * The days of the Model Lab's fixtures are counted back from the day their server started, so what a page writes for
 * them depends on today: a run of December reads "Dec 30 run" in December and "Dec 30, 2026 run" in January. A test
 * that checks such a day takes it from the fixture and writes it with the site's own rule.
 */

const STARTED = new Date()

/** What a page writes for a day, as the source of a pattern. In a run that goes into a new year, a page of either side of it. */
export function dayWritten(at: string): string {
  const said = [...new Set([formatDay(at, STARTED), formatDay(at)])]
  expect(said, `${at} is no day`).not.toContain(null)
  return said.length === 1 ? said[0]! : `(?:${said.join('|')})`
}

async function read<T>(page: Page, path: string): Promise<T> {
  const answer = await page.request.get(`/api/model-lab/${path}`)
  expect(answer.status(), path).toBe(200)
  return answer.json()
}

/** The title of a run's page, "Dec 4 run", as the source of a pattern: by the day that its thesis gives the run. `run`: its id, or its address. */
export async function runTitle(page: Page, run: string): Promise<string> {
  const id = new URL(run, 'http://localhost').pathname.split('/').pop()!
  const { thesisId } = await read<{ thesisId: string }>(page, `tests/${id}/results`)
  const { tests } = await read<{ tests: { id: string; at: string }[] }>(page, `theses/${thesisId}`)
  const at = tests.find((test) => test.id === id)?.at
  expect(at, `${id} is not among the runs of its thesis`).toBeTruthy()
  return `${dayWritten(at!)} run`
}

/** The day of a thesis's latest run, as its line on the home writes it. */
export async function testedDay(page: Page, thesis: string): Promise<string> {
  const id = new URL(thesis, 'http://localhost').pathname.split('/').pop()!
  const { theses } = await read<{ theses: { id: string; testedAt: string | null }[] }>(page, 'theses')
  const at = theses.find((line) => line.id === id)?.testedAt
  expect(at, `${id} has no run`).toBeTruthy()
  return dayWritten(at!)
}
