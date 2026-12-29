import 'server-only'
import { cache } from 'react'
import { load, type Loaded } from '../context'
import { ModelLabError } from '../contract'
import { isUuid } from '../validate'
import { labHref } from '../ia'
import { QuestionError } from './api'
import { questionContext } from './server'
import type { Answer, Drawing, QuestionRun } from './types'

export type QuestionRunPage =
  | Readonly<{ state: 'answer'; answer: Answer; drawing: Drawing | null; /** What the final test opened, once it ran. */ apart: Drawing | null; drawingFailed: boolean }>
  | Readonly<{ state: 'run'; run: QuestionRun }>
  | Readonly<{ state: 'ended'; href: string }>
  | Readonly<{ state: 'failed'; error: ModelLabError }>

const missing = (error: ModelLabError) => error.code === 'not-found'
const failed = (error: ModelLabError): QuestionRunPage => ({ state: 'failed', error })

/**
 * What `/lab/runs/{id}` shows when it is a question's: its answer, or its run while there is none.
 * `null` when it is not a question's, so the page of the runs with money takes it. Read once per request.
 */
export const readQuestionRun = cache(async (id: string, version: string | null): Promise<QuestionRunPage | null> => {
  const { api } = await questionContext()
  const wanted = version && /^[1-9]\d{0,6}$/.test(version) ? Number(version) : null
  const answer = await load(() => api.answer(id, { version: wanted }))
  if (answer.ok) {
    const { drawing, final_test: test, version: shown } = answer.data
    const [points, apart]: readonly (Loaded<Drawing> | null)[] = drawing
      ? await Promise.all([load(() => api.drawing(id, { version: shown?.number })), test?.state === 'finished' ? load(() => api.drawing(id, { version: shown?.number, part: 'apart' })) : null])
      : [null, null]
    return { state: 'answer', answer: answer.data, drawing: points?.ok ? points.data : null, apart: apart?.ok ? apart.data : null, drawingFailed: points?.ok === false }
  }
  const { error } = answer
  const waits = error instanceof QuestionError && error.reason === 'not_finished' ? error.detail?.run_id : null
  if (!missing(error) && !(typeof waits === 'string' && isUuid(waits))) return failed(error)
  const run = await load(() => api.questionRun(typeof waits === 'string' ? waits : id))
  if (!run.ok) return missing(run.error) ? null : failed(run.error)
  if (!run.data) return null
  if (run.data.state !== 'completed') return { state: 'run', run: run.data }
  if (run.data.kind === 'final_test') return { state: 'ended', href: labHref.answer(run.data.test_id, null, 'final-test') }
  const ended = run.data.result_test_id
  // An answer that is still being stored: the page of the run reads it again.
  return ended && ended !== id ? { state: 'ended', href: labHref.answer(ended) } : { state: 'run', run: run.data }
})
