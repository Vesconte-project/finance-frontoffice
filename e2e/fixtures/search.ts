import type { Page } from '@playwright/test'
import { answerSearch, readQuestion } from '../../lib/search/answer'
import { searchRows } from '../../lib/search/rows'

/**
 * Answers the site's search over these rows with the ranking of the server itself. What comes back counts the
 * questions and can hold them (`held`), refuse them (`fail`) or say that there were too many (`limit`, in seconds).
 */
export async function serveSearch(page: Page, rows: readonly object[], url = '**/api/tickers/search') {
  const list = searchRows(rows)
  const search = { asked: [] as Array<Record<string, unknown>>, fail: false, limit: null as number | null, held: null as ((question: Record<string, unknown>) => Promise<void> | void) | null }
  await page.route(url, async (route) => {
    const body = route.request().postDataJSON() as Record<string, unknown>
    search.asked.push(body)
    const { fail, limit } = search
    await search.held?.(body)
    if (limit !== null) return route.fulfill({ status: 429, headers: { 'retry-after': String(limit) }, json: { error: 'search_unavailable' } })
    if (fail) return route.fulfill({ status: 502, json: { error: 'search_unavailable' } })
    return route.fulfill({ json: answerSearch(list, readQuestion(body)!) })
  })
  return search
}
