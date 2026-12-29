'use client'

import { useRouter } from 'next/navigation'
import { useEffect } from 'react'
import { question } from '@/lib/model-lab/question/client'
import { pollTab } from '@/lib/model-lab/run-poll'

/** While the five numbers are being counted the page reads its answer again, and draws them when they are there. */
export default function CountingAgain({ testId, version }: { testId: string; version: number | null }) {
  const router = useRouter()
  useEffect(() => {
    let done = false
    return pollTab({
      read: () => question.answer(testId, { version }),
      onRead: (answer) => {
        if (done || answer.trust?.state === 'counting') return
        done = true
        router.refresh()
      },
      onFail: () => {},
    })
  }, [testId, version, router])
  return null
}
