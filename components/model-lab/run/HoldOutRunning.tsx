'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { buttonClass } from '@/components/ui/Button'
import { formatTime } from '@/lib/format-date'
import { labFetch } from '@/lib/model-lab/client'
import type { HoldOut, HoldOutCancel } from '@/lib/model-lab/contract'
import { stepMark } from '@/lib/model-lab/holdout-step'
import { pollStop, pollTab, type PollStop } from '@/lib/model-lab/run-poll'
import { cn } from '@/lib/utils'
import SessionEndedDialog from '../SessionEndedDialog'
import SignInLink from '../SignInLink'
import RetryDialog from '../thesis/RetryDialog'
import FocusKept from './FocusKept'

/**
 * Follows a hold-out that waits or runs (ENG-504), and can cancel it. It reads the hold-out alone,
 * and the page again only when that no longer stands where the page was drawn (`mark`): the numbers,
 * the reason it gave none, or the button to ask again are then the page's own. Once the session ended
 * it reads no more, and says so, until the reader comes back to the tab.
 */
export default function HoldOutRunning({ testId, jobId, mark, canCancel, saidId }: { testId: string; jobId: string; mark: string; canCancel: boolean; saidId: string }) {
  const router = useRouter()
  // When the hold-out was last read, whether the latest read failed, and whether the page stopped reading for it.
  const [readAt, setReadAt] = useState<string | null>(null)
  const [stalled, setStalled] = useState(false)
  const [stopped, setStopped] = useState<PollStop | null>(null)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState<'again' | 'signed-out' | null>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)

  useEffect(
    () =>
      pollTab({
        read: () => labFetch<HoldOut>(`tests/${testId}/holdout`),
        onRead: (next) => {
          setReadAt(new Date().toISOString())
          setStalled(false)
          setStopped(null)
          if (stepMark(next) !== mark) router.refresh()
        },
        onFail: (why) => {
          setStalled(true)
          // What stopped it stands until a read lands: the first read after the reader comes back can be refused once more.
          setStopped((now) => why ?? now)
          // Deleted, or no longer this account's to read: the page itself says which.
          if (why === 'gone') router.refresh()
        },
      }),
    [testId, mark, router]
  )

  async function cancel() {
    if (busy) return
    setBusy(true)
    try {
      await labFetch<HoldOutCancel>(`holdouts/${jobId}/cancel`, { method: 'POST' })
      router.refresh()
    } catch (error) {
      // It still runs, and would be charged for its numbers: say so right after the press.
      const why = pollStop(error)
      setFailed(why === 'signed-out' ? why : 'again')
      if (why === 'gone') router.refresh()
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      {canCancel ? (
        <FocusKept buttonRef={cancelRef} saidId={saidId}>
          <button
            ref={cancelRef}
            type="button"
            className={cn(buttonClass({ variant: 'secondary', size: 'sm' }), 'max-lg:min-h-11 aria-disabled:opacity-50')}
            onClick={() => void cancel()}
            aria-disabled={busy || undefined}
            aria-busy={busy || undefined}
            data-cancel-holdout=""
            data-in-person=""
          >
            {busy ? 'Cancelling…' : 'Cancel hold-out'}
          </button>
        </FocusKept>
      ) : null}
      {/* Always there, so that what it says is announced when it appears. */}
      <p role="status" className={cn('basis-full text-caption empty:absolute', stopped ? 'text-content-primary' : 'text-content-muted')} data-holdout-stalled="">
        {stopped === 'signed-out' ? (
          <>Your session ended. Sign in again to follow {canCancel ? 'or cancel it' : 'it'}. <SignInLink /></>
        ) : stopped === 'gone' ? (
          'This page can no longer read it. Reload to see where it stands.'
        ) : stalled ? (
          <>{readAt ? `Not read since ${formatTime(readAt)}. ` : 'Not read again yet. '}This page keeps trying; the hold-out goes on without it.</>
        ) : null}
      </p>
      <RetryDialog open={failed === 'again'} state="lab.run.holdout-cancel-failed" onClose={() => setFailed(null)} onRetry={() => void cancel()} returnFocusRef={cancelRef} />
      <SessionEndedDialog open={failed === 'signed-out'} state="lab.run.cancel-signed-out" onClose={() => setFailed(null)} returnFocusRef={cancelRef} />
    </>
  )
}
