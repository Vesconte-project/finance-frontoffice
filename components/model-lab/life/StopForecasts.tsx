'use client'

import { useRouter } from 'next/navigation'
import { useId, useRef, useState } from 'react'
import SessionEndedDialog from '@/components/model-lab/SessionEndedDialog'
import { buttonClass } from '@/components/ui/Button'
import Dialog from '@/components/ui/Dialog'
import PromptPanel from '@/components/ui/PromptPanel'
import { ModelLabError } from '@/lib/model-lab/contract'
import { life } from '@/lib/model-lab/life/client'
import { LIFE, STOP_WORDS } from '@/lib/model-lab/life/words'
import { stateCopy } from '@/lib/state-copy'
import styles from './life.module.css'

/** Stops the forecasts of a model. It asks first, because the way back is a new version. */
export default function StopForecasts({ id }: { id: string }) {
  const router = useRouter()
  const uid = useId()
  const copy = stateCopy('lab.life.stop-confirm')
  const [asking, setAsking] = useState(false)
  const [state, setState] = useState<'idle' | 'busy' | 'failed' | 'stopped' | 'ended'>('idle')
  const opener = useRef<HTMLButtonElement>(null), stay = useRef<HTMLButtonElement>(null), told = useRef<HTMLParagraphElement>(null)
  async function stop() {
    if (state === 'busy') return
    setState('busy')
    try {
      await life.stop(id)
      setState('stopped')
      setAsking(false)
      requestAnimationFrame(() => told.current?.focus())
      router.refresh()
    } catch (error) {
      if (error instanceof ModelLabError && error.code === 'unauthenticated') { setAsking(false); setState('ended') } else setState('failed')
    }
  }
  if (state === 'stopped') return <p ref={told} tabIndex={-1} role="status" className={`${styles.fine} focus:outline-none`} data-stopped="">{STOP_WORDS.stopped}</p>
  return (
    <>
      <button ref={opener} type="button" className={styles.quiet} onClick={() => { setState('idle'); setAsking(true) }}>{LIFE.stop}</button>
      <Dialog open={asking} onClose={() => setAsking(false)} labelledBy={`${uid}-title`} describedBy={`${uid}-description`} initialFocusRef={stay} returnFocusRef={opener}>
        <PromptPanel status={copy.status} statusLabel={copy.statusLabel} title={copy.title} titleId={`${uid}-title`} description={copy.description} descriptionId={`${uid}-description`} actions={(
          <div className="w-full space-y-3">
            <p role="status" className={state === 'failed' ? 'text-body-sm text-content-primary' : 'sr-only'}>{state === 'failed' ? STOP_WORDS.failed : ''}</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" data-in-person="" className={buttonClass()} aria-disabled={state === 'busy' || undefined} onClick={() => void stop()}>{state === 'busy' ? LIFE.stopping : copy.primary}</button>
              <button ref={stay} type="button" className={buttonClass({ variant: 'secondary' })} onClick={() => setAsking(false)}>{copy.secondary}</button>
            </div>
          </div>
        )} />
      </Dialog>
      <SessionEndedDialog open={state === 'ended'} state="lab.composer.refused.unauthenticated" onClose={() => setState('idle')} returnFocusRef={opener} />
    </>
  )
}
