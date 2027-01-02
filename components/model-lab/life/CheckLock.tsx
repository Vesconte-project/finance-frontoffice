'use client'

import { Lock } from 'lucide-react'
import { useState } from 'react'
import { life } from '@/lib/model-lab/life/client'
import type { Expected, Forecast } from '@/lib/model-lab/life/read'
import { checkSeal, type SealCheck } from '@/lib/model-lab/life/seal'
import { LIFE, lockedText, SEAL_WORDS } from '@/lib/model-lab/life/words'
import styles from './life.module.css'

/** When it was locked, and the way for anybody to work the lock out again. */
export default function CheckLock({ forecast, expected, near }: { forecast: Pick<Forecast, 'statement' | 'sealed_at' | 'seal'>; expected: Expected | null; near: string }) {
  const [state, setState] = useState<'idle' | 'busy' | 'failed' | SealCheck>('idle')
  const { seal } = forecast
  async function check() {
    if (state === 'busy') return
    setState('busy')
    try {
      setState(await checkSeal(life, { statement: forecast.statement, sha256: seal.sha256, night: seal.night }))
    } catch {
      setState('failed')
    }
  }
  return (
    <div className={styles.lock} data-lock={state}>
      <Lock size={15} strokeWidth={1.7} aria-hidden="true" />
      <div>
        <p>{lockedText(forecast.sealed_at, expected, near)} <button type="button" className={styles.quiet} aria-disabled={state === 'busy' || undefined} onClick={() => void check()}>{state === 'busy' ? LIFE.checking : LIFE.checkLock}</button></p>
        <p role="status">{state === 'idle' || state === 'busy' ? '' : SEAL_WORDS[state]}</p>
        {state === 'idle' || state === 'busy' ? null : <dl><dt>Its mark</dt><dd>{seal.sha256}</dd></dl>}
      </div>
    </div>
  )
}
