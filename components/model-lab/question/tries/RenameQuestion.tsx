'use client'

import { useRouter } from 'next/navigation'
import { useId, useRef, useState, type FormEvent } from 'react'
import { buttonClass } from '@/components/ui/Button'
import Dialog from '@/components/ui/Dialog'
import { ModelLabError } from '@/lib/model-lab/contract'
import { question } from '@/lib/model-lab/question/client'

/** Another name for a question. What the person wrote stays as it was. */
export default function RenameQuestion({ id, title, label = 'Rename', className }: { id: string; title: string; label?: string; className?: string }) {
  const router = useRouter()
  const uid = useId()
  const [open, setOpen] = useState(false)
  const [text, setText] = useState(title)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  async function save(event: FormEvent) {
    event.preventDefault()
    const name = text.trim()
    if (busy || !name) return
    setBusy(true)
    setProblem(null)
    try {
      await question.rename(id, name)
      setOpen(false)
      router.refresh()
    } catch (error) {
      setProblem(error instanceof ModelLabError ? error.message : 'It was not saved. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <button ref={buttonRef} type="button" onClick={() => { setText(title); setProblem(null); setOpen(true) }} className={className ?? buttonClass({ variant: 'secondary' })}>{label}</button>
      <Dialog open={open} onClose={() => setOpen(false)} labelledBy={`${uid}-title`} initialFocusRef={inputRef} returnFocusRef={buttonRef}>
        <form onSubmit={(event) => void save(event)} className="w-[min(30rem,calc(100vw-3rem))] space-y-4 rounded-md border border-[var(--line)] bg-[var(--surface)] p-5">
          <h2 id={`${uid}-title`} className="text-section-title text-content-primary">Rename the question</h2>
          <label className="block space-y-1.5 text-body-sm text-content-secondary">
            <span>Name</span>
            <input ref={inputRef} value={text} maxLength={200} required onChange={(event) => setText(event.target.value)} className="block h-11 w-full rounded-md border border-[var(--text)] bg-[var(--surface)] px-3 text-base text-content-primary focus-visible:outline-2 focus-visible:outline-[var(--accent)]" />
          </label>
          {problem ? <p role="alert" className="text-body-sm text-content-primary">{problem}</p> : null}
          <div className="flex gap-2">
            <button type="submit" aria-disabled={busy || undefined} className={buttonClass()}>Save</button>
            <button type="button" onClick={() => setOpen(false)} className={buttonClass({ variant: 'secondary' })}>Cancel</button>
          </div>
        </form>
      </Dialog>
    </>
  )
}
