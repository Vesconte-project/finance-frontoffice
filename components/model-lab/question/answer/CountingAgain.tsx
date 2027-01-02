'use client'

import { useRouter } from 'next/navigation'
import { useCallback } from 'react'
import { question } from '@/lib/model-lab/question/client'
import LuckWait from './LuckWait'

/** While the five numbers are being counted the page reads its answer again, and draws them when they are there. */
export default function CountingAgain({ testId, version }: { testId: string; version: number | null }) {
  const router = useRouter()
  const read = useCallback(async () => {
    const answer = await question.answer(testId, { version })
    if (answer.trust?.state !== 'counting') router.refresh()
  }, [testId, version, router])
  return <LuckWait read={read} />
}
