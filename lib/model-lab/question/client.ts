import { goToClosingPage, saysAccountClosing } from '../../account/closing'
import { ModelLabError } from '../contract'
import { QuestionError, queryText, questionApi, type Send } from './api'

/** The browser's only way to a question: the local route, which passes the call on and the answer back as it was sent. */
const send: Send = async (method, path, { query, body, key, signal }) => {
  let response: Response
  try {
    response = await fetch(`/api/model-lab/question${path}${queryText(query)}`, {
      method, cache: 'no-store', credentials: 'same-origin', signal,
      headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(key ? { 'Idempotency-Key': key } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error
    throw new ModelLabError('upstream')
  }
  const json: unknown = await response.json().catch(() => null)
  if (!response.ok) {
    if (saysAccountClosing(response.status, json)) return goToClosingPage()
    const retry = response.headers.get('Retry-After')
    const detail = (json as { detail?: unknown } | null)?.detail
    throw new QuestionError(response.status, retry && /^\d{1,9}$/.test(retry) ? Number(retry) : null, detail && typeof detail === 'object' ? (detail as Record<string, unknown>) : null)
  }
  if (json === null) throw new ModelLabError('upstream')
  return json
}

export const question = questionApi(send)

/** The address of one file of an answer, for a link: the browser writes it to disk as it comes. */
export const fileHref = (testId: string, name: string): string => `/api/model-lab/question/tests/${testId}/files/${encodeURIComponent(name)}`
