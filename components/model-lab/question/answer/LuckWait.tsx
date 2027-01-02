'use client'

import { useEffect, useRef, useState } from 'react'
import { buttonClass } from '@/components/ui/Button'
import { RESULT } from '@/lib/model-lab/question/words'
import { pollTab, type PollStop } from '@/lib/model-lab/run-poll'

/** The luck is normally there within seconds. When it is not after this long, the reader asks for it. */
const WAIT_MS = 60_000

/**
 * Reads again until the luck is counted, for a minute. After that it says that the luck is not there yet, with a
 * button for one more minute. `read` tells the page what it read, and keeps its identity between renders.
 */
export default function LuckWait({ read, onStop }: { read: () => Promise<void>; onStop?: (why: PollStop) => void }) {
  const [waited, setWaited] = useState(false)
  const line = useRef<HTMLParagraphElement>(null)
  useEffect(() => {
    if (waited) return
    const stop = pollTab({ read, onRead: () => {}, onFail: (why) => { if (why) onStop?.(why) } })
    const end = setTimeout(() => setWaited(true), WAIT_MS)
    return () => { clearTimeout(end); stop() }
  }, [waited, read, onStop])
  return (
    <div className={waited ? 'mt-3 flex flex-wrap items-center gap-x-4 gap-y-2' : 'sr-only'} data-luck-wait={waited ? 'ended' : 'reading'}>
      <p ref={line} tabIndex={-1} role="status" className="text-body-sm text-content-secondary">{waited ? RESULT.luckNotYet : ''}</p>
      {waited ? <button type="button" onClick={() => { line.current?.focus({ preventScroll: true }); setWaited(false) }} className={buttonClass({ variant: 'secondary', size: 'sm' })}>{RESULT.readAgain}</button> : null}
    </div>
  )
}
