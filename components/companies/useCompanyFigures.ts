import { useCallback, useEffect, useState } from 'react'
import { parseCompanyFigures, type CompanyFigures } from '@/lib/companies/contract'
import { retryAfterMs } from '@/lib/retry-policy'

export type FiguresRead =
  | { status: 'loading' }
  | { status: 'ready'; answer: CompanyFigures }
  /** `waitMs` when the answer said how long to wait before asking again. */
  | { status: 'failed'; waitMs: number | null }

async function readFigures(signal: AbortSignal): Promise<FiguresRead> {
  try {
    const response = await fetch('/api/companies/figures', { signal })
    if (!response.ok) return { status: 'failed', waitMs: response.status === 429 ? retryAfterMs(response.headers.get('retry-after')) : null }
    const answer = parseCompanyFigures(await response.json())
    return answer ? { status: 'ready', answer } : { status: 'failed', waitMs: null }
  } catch {
    return { status: 'failed', waitMs: null }
  }
}

/** Every company with its figures, asked for once. What the reader chooses is never sent. */
export function useCompanyFigures(): { read: FiguresRead; retry: () => void } {
  const [attempt, setAttempt] = useState(0)
  const [read, setRead] = useState<FiguresRead>({ status: 'loading' })
  useEffect(() => {
    const request = new AbortController()
    void readFigures(request.signal).then((answer) => {
      if (!request.signal.aborted) setRead(answer)
    })
    return () => request.abort()
  }, [attempt])
  const retry = useCallback(() => {
    setRead({ status: 'loading' })
    setAttempt((last) => last + 1)
  }, [])
  return { read, retry }
}
