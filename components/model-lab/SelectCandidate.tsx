'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { TriangleAlert } from 'lucide-react'
import { labFetch, describeError } from '@/lib/model-lab/client'
import Button from '@/components/ui/Button'

/** Admins only. Selecting is the frontoffice step; approval happens in the backoffice. */
export default function SelectCandidate({ thesisId, selected }: { thesisId: string; selected: boolean }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [asked, setAsked] = useState(false)
  const doneRef = useRef<HTMLSpanElement>(null)

  // After a select lands, the button becomes the "Candidate" label: focus follows it.
  useEffect(() => {
    if (asked && selected) doneRef.current?.focus()
  }, [asked, selected])

  async function select() {
    setBusy(true)
    setError('')
    try {
      await labFetch('admin/candidates', { method: 'POST', body: { thesisId } })
      setAsked(true)
      router.refresh()
    } catch (problem) {
      setError(describeError(problem))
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
    <span className="inline-flex flex-col items-start gap-1.5">
      <Button variant="secondary" size="sm" onClick={select} disabled={busy}>{busy ? 'Selecting…' : 'Select as candidate'}</Button>
      {error ? (
        <span role="alert" className="inline-flex items-start gap-1.5 text-caption text-content-primary">
          <TriangleAlert aria-hidden="true" className="mt-px h-3.5 w-3.5 shrink-0 text-content-muted" />
          {error}
        </span>
      ) : null}
    </span>
  )
}
