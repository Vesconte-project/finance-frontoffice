'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { Users } from 'lucide-react'
import { labFetch } from '@/lib/model-lab/client'
import Button, { buttonClass } from '@/components/ui/Button'
import { cn } from '@/lib/utils'
import RetryDialog from './RetryDialog'

/** Admins only. Sharing is between admins; a customer's model is never shared. */
export default function ShareWithAdmins({ thesisId, shared }: { thesisId: string; shared: boolean }) {
  const router = useRouter()
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const openRef = useRef<HTMLButtonElement>(null)
  const shareRef = useRef<HTMLButtonElement>(null)
  const doneRef = useRef<HTMLSpanElement>(null)
  const [justShared, setJustShared] = useState(false)

  // After sharing, the button becomes the "Shared" fact: focus moves to it, not to the page.
  useEffect(() => {
    if (shared && justShared) doneRef.current?.focus()
  }, [shared, justShared])

  async function share() {
    setBusy(true)
    try {
      await labFetch(`theses/${thesisId}/share`, { method: 'POST', body: {} })
      setConfirming(false)
      setJustShared(true)
      router.refresh()
    } catch {
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }

  if (shared) {
    return (
      <span ref={doneRef} tabIndex={-1} className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[var(--line)] px-3 text-label-sm text-content-secondary focus:outline-none focus-visible:outline-2 focus-visible:outline-[var(--accent)]">
        <Users aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={1.5} />
        Shared with admins
      </span>
    )
  }
  return (
    <>
      <button ref={openRef} type="button" className={buttonClass({ variant: 'secondary', size: 'sm' })} aria-expanded={confirming} onClick={() => setConfirming((v) => !v)}>Share with admins</button>
      {confirming ? (
        <div role="group" aria-labelledby={`share-${thesisId}`} className="basis-full space-y-3 rounded-md border border-[var(--line-strong)] bg-[var(--surface)] p-4">
          <p id={`share-${thesisId}`} className="text-card-title text-content-primary">Share with the other admins?</p>
          <p className="text-body-sm text-content-muted">They can read it and select it as a candidate. Only you can edit it.</p>
          <div className="flex gap-2">
            <button ref={shareRef} type="button" data-in-person="" className={cn(buttonClass({ size: 'sm' }), 'disabled:opacity-50')} onClick={share} disabled={busy}>{busy ? 'Sharing…' : 'Share'}</button>
            <Button size="sm" variant="ghost" onClick={() => { setConfirming(false); openRef.current?.focus() }}>Cancel</Button>
          </div>
        </div>
      ) : null}
      <RetryDialog open={failed} state="lab.thesis.share-failed" onClose={() => setFailed(false)} onRetry={() => void share()} returnFocusRef={shareRef} />
    </>
  )
}
