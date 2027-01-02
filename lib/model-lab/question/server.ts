import 'server-only'
import { cache } from 'react'
import { cookies } from 'next/headers'
import { PlatformError } from '../../platform-client'
import type { PlatformSession } from '../../platform-server'
import { ModelLabError } from '../contract'
import { labContext } from '../context'
import { FIXTURE_STATE_COOKIE } from '../fixtures/source'
import { lifeExampleSend } from '../fixtures/life'
import { exampleSend } from '../fixtures/question-source'
import { modelLabMode } from '../mode'
import { requireSurface } from '../../surface-access'
import { LAB_BASE } from '../ia'
import { QuestionError, queryText, questionApi, type QuestionApi, type Send } from './api'
import type { Viewer } from '../contract'
import type { Coins } from './types'

/** The platform, on the session of the request. Nothing is renamed: the keys of a question are data. */
function platformSend(session: PlatformSession): Send {
  const account = session.account.id
  return async (method, path, { query, body, key }) => {
    try {
      const response = await session.request(`/model-lab${path}${queryText(method === 'GET' ? { ...query, account_id: account } : query)}`, { method, ...(body ? { body: { account_id: account, ...body } } : {}), idempotencyKey: key })
      return await response.json()
    } catch (error) {
      if (error instanceof PlatformError) throw new QuestionError(error.status, error.retryAfter, error.detail && typeof error.detail === 'object' ? (error.detail as Record<string, unknown>) : null)
      throw new ModelLabError('upstream')
    }
  }
}

export async function questionSend(session: PlatformSession | null): Promise<Send> {
  if (modelLabMode() === 'fixtures') {
    const state = (await cookies()).get(FIXTURE_STATE_COOKIE)?.value
    return lifeExampleSend(state, exampleSend(state))
  }
  if (!session) throw new ModelLabError('unavailable')
  return platformSend(session)
}

export const coinsOf = (viewer: Viewer): Coins => (viewer.quota.remaining === null ? null : { remaining: viewer.quota.remaining, unit: viewer.quota.unit })

/** The questions of this request, for a page: it asks the right first, as every page of the Lab does. */
export const questionContext = cache(async (): Promise<Readonly<{ api: QuestionApi; viewer: Viewer }>> => {
  const { viewer } = await labContext()
  return { api: questionApi(await questionSend(await requireSurface(LAB_BASE))), viewer }
})
