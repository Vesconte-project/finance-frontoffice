import { BackendDataError } from '../../../../lib/backend'
import { fromElsewhere } from '../../../../lib/own-page'
import { answerSearch, readQuestion } from '../../../../lib/search/answer'
import { readSearchList } from '../../../../lib/search/list'
import { MOST } from '../../../../lib/search/question'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const send = (body: unknown, status = 200, retryAfter: string | null = null) =>
  Response.json(body, { status, headers: { 'cache-control': 'private, no-store', ...(retryAfter ? { 'retry-after': retryAfter } : {}) } })

/**
 * The search of the site. What the reader typed and last opened comes in the body, is used for this answer, and is
 * kept nowhere: not in an address, a log, an error or a cache. The reader's limits come first (`lib/search/list.ts`).
 */
export async function POST(request: Request) {
  // A page of another site would spend the reader's searches.
  if (fromElsewhere(request)) return send({ error: 'search_forbidden' }, 403)
  try {
    const list = await readSearchList()
    const body = await request.text()
    let question = null
    if (body.length <= MOST.body) try { question = readQuestion(JSON.parse(body)) } catch { /* Not JSON: no question. */ }
    return question ? send(answerSearch(list, question)) : send({ error: 'search_question_invalid' }, 400)
  } catch (error) {
    const refusal = error instanceof BackendDataError ? error : null
    const status = [401, 403, 429, 503].includes(refusal?.status ?? 0) ? refusal!.status! : 502
    // The name alone: a message could repeat what was typed.
    if (status !== 429) console.error('[api/tickers/search] unavailable', { status, upstream: refusal?.status ?? null, error: error instanceof Error ? error.name : 'unknown' })
    return send({ error: 'search_unavailable' }, status, refusal?.retryAfter ?? (status === 503 ? '30' : null))
  }
}
