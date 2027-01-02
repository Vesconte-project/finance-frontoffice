'use client'

import { useRouter } from 'next/navigation'
import { useCallback } from 'react'
import { question } from '@/lib/model-lab/question/client'
import type { Side } from '@/lib/model-lab/question/compare'
import LuckWait from '../answer/LuckWait'

/** While the difference is being counted the page asks for it again, and draws it when it is there. */
export default function ComparingAgain({ a, b }: Readonly<{ a: Side; b: Side }>) {
  const router = useRouter()
  const [one, oneVersion, other, otherVersion] = [a.testId, a.version, b.testId, b.version]
  const read = useCallback(async () => {
    const apart = await question.compare({ testId: one, version: oneVersion }, { testId: other, version: otherVersion })
    if (apart.state !== 'counting') router.refresh()
  }, [one, oneVersion, other, otherVersion, router])
  return <LuckWait read={read} />
}
