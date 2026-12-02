'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useId, useRef, useState } from 'react'
import { labFetch } from '@/lib/model-lab/client'
import { buttonClass } from '@/components/ui/Button'
import Dialog from '@/components/ui/Dialog'
import PromptPanel from '@/components/ui/PromptPanel'
import { stateCopy } from '@/lib/state-copy'

/** Admins only. Selecting is the frontoffice step; approval happens in the backoffice. */
export default function SelectCandidate({ thesisId, selected }: { thesisId: string; selected: boolean }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const [asked, setAsked] = useState(false)
  const doneRef = useRef<HTMLSpanElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const retryRef = useRef<HTMLButtonElement>(null)
  const titleId = `${useId()}-select-failed`
  const copy = stateCopy('lab.admin.select-failed')

  // After a select lands, the button becomes the "Candidate" label: focus follows it.
  useEffect(() => {
    if (asked && selected) doneRef.current?.focus()
  }, [asked, selected])

  async function select() {
    setBusy(true)
    setFailed(false)
    try {
      await labFetch('admin/candidates', { method: 'POST', body: { thesisId } })
      setAsked(true)
      router.refresh()
    } catch {
      // A failure right after the press is a dialog (design-system.md, "States").
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }

  if (selected) {
    return (
      <span ref={doneRef} tabIndex={-1} className="inline-flex h-9 items-center rounded-md border border-[var(--line)] px-3 text-label-sm text-content-secondary focus:outline-2 focus:outline-[var(--accent)]">
        Candidate
      </span>
    )
  }
  return (
    <>
      <button ref={buttonRef} type="button" className={buttonClass({ variant: 'secondary', size: 'sm' })} onClick={select} disabled={busy}>{busy ? 'Selecting…' : 'Select as candidate'}</button>
      <Dialog open={failed} onClose={() => setFailed(false)} labelledBy={titleId} initialFocusRef={retryRef} returnFocusRef={buttonRef}>
        <PromptPanel
          surface="dialog"
          status={copy.status}
          statusLabel={copy.statusLabel}
          title={copy.title}
          titleId={titleId}
          section="Model Lab"
          actions={(
            <button ref={retryRef} type="button" className={buttonClass({ variant: 'primary', size: 'md' })} onClick={() => { setFailed(false); void select() }}>
              {copy.primary}
            </button>
          )}
        />
      </Dialog>
    </>
  )
}
