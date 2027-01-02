'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { buttonClass } from '@/components/ui/Button'
import { LIFE } from '@/lib/model-lab/life/words'
import { question } from '@/lib/model-lab/question/client'
import { RUN_TEXT } from '@/lib/model-lab/question/words'
import styles from './life.module.css'

/** Stops a test that waits or runs, as its own page does. */
export default function StopTest({ id, title }: { id: string; title: string }) {
  const router = useRouter()
  const [state, setState] = useState<'idle' | 'busy' | 'failed' | 'stopped'>('idle')
  async function stop() {
    if (state === 'busy') return
    setState('busy')
    try {
      await question.cancel(id)
      setState('stopped')
      router.refresh()
    } catch {
      setState('failed')
    }
  }
  return (
    <span className="text-right">
      {state === 'stopped' ? null : <button type="button" data-in-person="" className={buttonClass({ variant: 'secondary', size: 'sm' })} aria-label={`${LIFE.stopTest}: ${title}`} aria-disabled={state === 'busy' || undefined} onClick={() => void stop()}>{state === 'busy' ? LIFE.stopping : LIFE.stopTest}</button>}
      <span role="status" className={styles.small}>{state === 'failed' ? LIFE.stopFailed : state === 'stopped' ? `${LIFE.stopped}. ${RUN_TEXT.cameBack}` : ''}</span>
    </span>
  )
}
