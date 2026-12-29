'use client'

import { useEffect, useState } from 'react'
import { ModelLabError } from '@/lib/model-lab/contract'
import { question } from '@/lib/model-lab/question/client'
import type { Measure } from '@/lib/model-lab/question/types'

const WAIT_MS = 180
/** The server looks for a word of this length at most. */
const LONGEST = 100
export type Found = Readonly<{ of: string; items: readonly Measure[]; total: number; failed: string | null }>
const NONE: Found = { of: '', items: [], total: 0, failed: null }

/** What there is with these words in its name. `q` null looks for nothing. The last list stays until the next one is here. */
export function useMeasures(q: string | null, limit: number, attempt = 0): Readonly<{ found: Found; waiting: boolean }> {
  const [found, setFound] = useState<Found>(NONE)
  const asked = q === null || q.length > LONGEST ? null : q
  const key = `${attempt}:${asked}`
  useEffect(() => {
    if (asked === null) return
    const abort = new AbortController()
    const timer = setTimeout(() => {
      question.measures({ q: asked, limit }, abort.signal).then(
        ({ items, total }) => { if (!abort.signal.aborted) setFound({ of: key, items, total, failed: null }) },
        (error: unknown) => { if (!abort.signal.aborted) setFound({ of: key, items: [], total: 0, failed: (error instanceof ModelLabError ? error : new ModelLabError('upstream')).message }) })
    }, asked === '' ? 0 : WAIT_MS)
    return () => { clearTimeout(timer); abort.abort() }
  }, [asked, key, limit])
  return { found: asked === null ? NONE : found, waiting: asked !== null && found.of !== key }
}
