'use client'

import { useCallback, useEffect, useRef } from 'react'
import type { Read } from '@/lib/account/model'
import { announce, prepareAnnouncements } from './announce'

/**
 * "Try again" on one read, answered aloud: the block draws what came, but whoever cannot see it would
 * hear only that it is loading. Nothing is said for a read the reader did not ask for again.
 */
export function useRetry(status: Read<unknown>['status'], retry: () => void, words: Readonly<{ ready: string; failed: string }>): () => void {
  const asked = useRef(false)
  const { ready, failed } = words

  useEffect(prepareAnnouncements, [])
  useEffect(() => {
    if (!asked.current || status === 'loading') return
    asked.current = false
    announce(status === 'ready' ? ready : failed)
  }, [status, ready, failed])

  return useCallback(() => {
    asked.current = true
    retry()
  }, [retry])
}
