'use client'

import { useMemo } from 'react'
import { useRouter } from 'next/navigation'
import ClosingPage from '@/components/account/closing/ClosingPage'
import type { ActionResult } from '@/lib/account/model'
import { keepAccount, type ClosingAnswer } from '@/lib/account/removals'
import { keepingAnswer } from '../fake-account'

const LATER = () => new Promise<void>((done) => setTimeout(done, 600))

/** The product's own page and its own reading of an answer; only the answer is made up. */
export default function ClosingStage({ answer, fail }: Readonly<{ answer: ClosingAnswer; fail: string | null }>) {
  const router = useRouter()
  const actions = useMemo(() => ({
    keep: (id: string) => keepAccount(id, async (path) => {
      await LATER()
      return keepingAnswer(path, fail)
    }),
    signOut: async (): Promise<ActionResult> => {
      await LATER()
      router.push('/qa/account')
      return { ok: true }
    },
    readAgain: () => window.location.reload(),
  }), [fail, router])
  return <ClosingPage answer={answer} actions={actions} home="/qa/account/house?state=pro" />
}
