'use client'

import { useRouter } from 'next/navigation'
import { keepDraft } from '@/lib/model-lab/question/draft'
import { labHref } from '@/lib/model-lab/ia'
import type { From, Move } from '@/lib/model-lab/question/types'

/** Opens the page to ask with a change made to this question: the draft stays in the tab, never in the address. */
export function useAsk(): (from: From, moves: readonly Move[]) => void {
  const router = useRouter()
  return (from, moves) => {
    keepDraft({ question: null, from, dropped: [], typed: null, moves })
    router.push(labHref.ask())
  }
}
