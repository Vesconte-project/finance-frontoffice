'use client'

import { useRef, useState } from 'react'
import { labFetch } from '@/lib/model-lab/client'
import type { Note as NoteDto, Version } from '@/lib/model-lab/contract'
import Button, { buttonClass } from '@/components/ui/Button'
import PromptPanel from '@/components/ui/PromptPanel'
import { stateCopy } from '@/lib/state-copy'
import { formatDay } from '@/lib/format-date'
import { cn } from '@/lib/utils'
import { CountDots } from '../alerts/marks'
import { Section } from '../ui'
import RetryDialog from './RetryDialog'

export default function NotesTab({ thesisId, notes, versions, holding, total }: { thesisId: string; notes: readonly NoteDto[]; versions: readonly Version[]; holding: number; total: number; nowMs?: number }) {
  const [list, setList] = useState(notes)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const fieldRef = useRef<HTMLTextAreaElement>(null)
  const saveRef = useRef<HTMLButtonElement>(null)
  const listRef = useRef<HTMLHeadingElement>(null)
  const empty = stateCopy('lab.thesis.notes-empty')

  async function save(event?: React.FormEvent) {
    event?.preventDefault()
    if (!text.trim() || busy) return
    setBusy(true)
    try {
      const note = await labFetch<NoteDto>(`theses/${thesisId}/notes`, { method: 'POST', body: { text } })
      setList((current) => [note, ...current])
      setText('')
      // The new note is the result of the action: focus its list.
      requestAnimationFrame(() => listRef.current?.focus())
    } catch {
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="min-w-0 space-y-6">
        <Section title="New note">
          <form onSubmit={save} className="space-y-3">
            <label htmlFor="note" className="sr-only">Your note</label>
            <textarea
              ref={fieldRef}
              id="note"
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={3}
              maxLength={4000}
              placeholder="What you decided, and why"
              className="w-full rounded-md border border-[var(--line)] bg-[var(--surface)] p-3 text-sm text-content-primary focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="flex flex-wrap items-center gap-2 text-caption text-content-muted">
                Saved with today’s checks
                <CountDots before={null} after={{ count: holding, of: total }} noun="checks hold" />
              </p>
              <button ref={saveRef} type="submit" disabled={busy || !text.trim()} className={cn(buttonClass(), 'disabled:opacity-50')}>{busy ? 'Saving…' : 'Save note'}</button>
            </div>
          </form>
        </Section>
        <section aria-labelledby="notes-heading" className="space-y-3">
          <h2 id="notes-heading" ref={listRef} tabIndex={-1} className="text-card-title text-content-primary focus:outline-none">
            Your notes <span className="ml-1 font-mono text-caption tabular-nums text-content-muted">{list.length}</span>
          </h2>
          {list.length === 0 ? (
            <PromptPanel
              surface="inline"
              status={empty.status}
              statusLabel={empty.statusLabel}
              title={empty.title}
              description={empty.description}
              actions={<Button variant="secondary" onClick={() => fieldRef.current?.focus()}>{empty.primary}</Button>}
            />
          ) : (
            <ol className="relative space-y-5 border-l border-[var(--line)] pl-5">
              {list.map((n) => (
                <li key={n.id} className="relative">
                  <span aria-hidden="true" className="absolute -left-[25px] top-1.5 block h-2 w-2 rounded-full border border-[var(--text-muted)] bg-[var(--surface)]" />
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-caption text-content-muted">
                    <time dateTime={n.at} className="font-mono text-content-primary">{formatDay(n.at) ?? ''}</time>
                    <CountDots before={null} after={{ count: n.checksHolding, of: total }} noun="checks held" />
                  </div>
                  <p className="text-body-sm mt-1 max-w-[65ch] whitespace-pre-wrap text-content-primary">{n.text}</p>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
      <Section title="Versions" aside={`${versions.length}`}>
        <ol className="relative space-y-4 border-l border-[var(--line)] pl-5">
          {versions.map((v) => (
            <li key={v.id} className="relative">
              <span aria-hidden="true" className={cn('absolute -left-[25px] top-1.5 block h-2 w-2 rounded-full', v.current ? 'bg-[var(--text)]' : 'border border-[var(--text-muted)] bg-[var(--surface)]')} />
              <p className="flex flex-wrap items-baseline gap-x-2 text-caption text-content-muted">
                <span className="font-mono text-body-sm font-medium text-content-primary">{v.label}</span>
                <time dateTime={v.at} className="font-mono">{formatDay(v.at) ?? ''}</time>
                {v.current ? <span className="rounded-sm border border-[var(--line-strong)] px-1 text-content-primary">Current</span> : null}
              </p>
              <p className="text-body-sm text-content-muted">{v.summary}</p>
            </li>
          ))}
        </ol>
      </Section>
      <RetryDialog open={failed} state="lab.thesis.note-failed" onClose={() => setFailed(false)} onRetry={() => void save()} returnFocusRef={saveRef} />
    </div>
  )
}
