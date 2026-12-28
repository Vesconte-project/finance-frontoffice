'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { buttonClass } from '@/components/ui/Button'
import { formatTime } from '@/lib/format-date'
import { labFetch } from '@/lib/model-lab/client'
import type { HoldOut, HoldOutCancel } from '@/lib/model-lab/contract'
import { stepMark } from '@/lib/model-lab/holdout-step'
import { runPoll } from '@/lib/model-lab/run-poll'
import { cn } from '@/lib/utils'
import RetryDialog from '../thesis/RetryDialog'

/** The button goes when the hold-out ends or is being cancelled: focus it held then moves to the sentence that says so. */
function CancelButton({ buttonRef, busy, onCancel, saidId }: { buttonRef: RefObject<HTMLButtonElement | null>; busy: boolean; onCancel: () => void; saidId: string }) {
  useLayoutEffect(() => {
    const button = buttonRef.current
    return () => {
      if (button && document.activeElement === button) document.getElementById(saidId)?.focus()
    }
  }, [buttonRef, saidId])
  return (
    <button
      ref={buttonRef}
      type="button"
      className={cn(buttonClass({ variant: 'secondary', size: 'sm' }), 'max-lg:min-h-11 aria-disabled:opacity-50')}
      onClick={onCancel}
      aria-disabled={busy || undefined}
      aria-busy={busy || undefined}
      data-cancel-holdout=""
    >
      {busy ? 'Cancelling…' : 'Cancel hold-out'}
    </button>
  )
}

/**
 * Follows a hold-out that waits or runs (ENG-504), and can cancel it. It reads the hold-out alone,
 * and the page again only when that no longer stands where the page was drawn (`mark`): the numbers,
 * the reason it gave none, or the button to ask again are then the page's own.
 */
export default function HoldOutRunning({ testId, jobId, mark, canCancel, saidId }: { testId: string; jobId: string; mark: string; canCancel: boolean; saidId: string }) {
  const router = useRouter()
  // When the hold-out was last read, and whether the latest read failed: the page keeps reading.
  const [readAt, setReadAt] = useState<string | null>(null)
  const [stalled, setStalled] = useState(false)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const cancelRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const poll = runPoll({
      read: () => labFetch<HoldOut>(`tests/${testId}/holdout`),
      hidden: () => document.hidden,
      onRead: (next) => {
        setReadAt(new Date().toISOString())
        setStalled(false)
        if (stepMark(next) !== mark) router.refresh()
      },
      onFail: () => setStalled(true),
    })
    document.addEventListener('visibilitychange', poll.shown)
    return () => {
      document.removeEventListener('visibilitychange', poll.shown)
      poll.stop()
    }
  }, [testId, mark, router])

  async function cancel() {
    if (busy) return
    setBusy(true)
    try {
      await labFetch<HoldOutCancel>(`holdouts/${jobId}/cancel`, { method: 'POST' })
      router.refresh()
    } catch {
      // It still runs, and would be charged for its numbers: say so right after the press.
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      {canCancel ? <CancelButton buttonRef={cancelRef} busy={busy} onCancel={() => void cancel()} saidId={saidId} /> : null}
      {stalled ? (
        <p role="status" className="basis-full text-caption text-content-muted" data-holdout-stalled="">
          {readAt ? `Not read since ${formatTime(readAt)}. ` : 'Not read again yet. '}This page keeps trying; the hold-out goes on without it.
        </p>
      ) : null}
      <RetryDialog open={failed} state="lab.run.holdout-cancel-failed" onClose={() => setFailed(false)} onRetry={() => void cancel()} returnFocusRef={cancelRef} />
    </>
  )
}
