'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import LabPath from '@/components/model-lab/LabPath'
import { buttonClass } from '@/components/ui/Button'
import PromptPanel from '@/components/ui/PromptPanel'
import { ModelLabError } from '@/lib/model-lab/contract'
import { labHref } from '@/lib/model-lab/ia'
import { question } from '@/lib/model-lab/question/client'
import { count } from '@/lib/model-lab/question/numbers'
import { ROW_STATES, TYPES } from '@/lib/model-lab/question/read'
import type { Questions } from '@/lib/model-lab/question/types'
import { LAB, RUN_STATE_WORDS, TYPE_WORDS } from '@/lib/model-lab/question/words'
import QuestionRowLine from './QuestionRowLine'

/** Every run of the reader, the runs with money too. "Money" leaves for the same page with the columns that only those runs have. */
export type QuestionListProps = Readonly<{ first: Questions }>
type Filter = Readonly<{ q: string; type: string; state: string; kept: boolean }>
const NONE: Filter = { q: '', type: '', state: '', kept: false }
const FIELD = 'h-11 rounded-md border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-body-sm text-content-primary focus-visible:outline-2 focus-visible:outline-[var(--accent)]'

export default function QuestionList({ first }: QuestionListProps) {
  const router = useRouter()
  const [filter, setFilter] = useState<Filter>(NONE)
  const [read, setRead] = useState<Questions>(first)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const latest = useRef(0)
  const touched = useRef(false)
  const filtered = filter.q.trim() !== '' || filter.type !== '' || filter.state !== '' || filter.kept

  async function load(next: Filter, cursor: string | null) {
    const turn = ++latest.current
    setBusy(true)
    setProblem(null)
    try {
      const page = await question.questions({ q: next.q.trim(), type: next.type, state: next.state, kept: next.kept ? 'true' : '', cursor })
      if (turn === latest.current) setRead((before) => (cursor ? { ...page, items: [...before.items, ...page.items] } : page))
    } catch (error) {
      if (turn === latest.current) setProblem(error instanceof ModelLabError ? error.message : 'It did not load. Try again.')
    } finally {
      if (turn === latest.current) setBusy(false)
    }
  }

  // The words typed wait for a pause; a choice is read at once.
  useEffect(() => {
    if (!touched.current) return
    const timer = setTimeout(() => void load(filter, null), 250)
    return () => clearTimeout(timer)
  }, [filter])
  const change = (part: Partial<Filter>) => { touched.current = true; setFilter((f) => ({ ...f, ...part })) }

  const nothing = read.items.length === 0
  return (
    <div className="min-w-0 space-y-6" data-question-list="">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <LabPath steps={[{ label: LAB.runs }]} />
          <h1 className="text-[26px] font-medium leading-tight text-content-primary sm:text-[30px]">Runs</h1>
        </div>
        <Link href={labHref.ask()} className={buttonClass()}>{LAB.ask}</Link>
      </header>
      {nothing && !filtered && !problem ? (
        <PromptPanel surface="inline" status="empty" statusLabel="Empty" title="No runs yet" description="Each question you run is kept here." actions={<Link href={labHref.ask()} className={buttonClass()}>Ask a question</Link>} />
      ) : (
        <section aria-label="Your runs" className="min-w-0 rounded-md border border-[var(--line)] bg-[var(--surface)] px-5 py-4 sm:px-6" aria-busy={busy || undefined}>
          <div className="flex flex-wrap items-center gap-2.5 border-b border-[var(--line)] pb-4">
            <input type="search" value={filter.q} maxLength={100} onChange={(event) => change({ q: event.target.value })} aria-label="Find a question" placeholder="Find a question" className={`${FIELD} min-w-0 flex-1 basis-52`} />
            <select value={filter.type} onChange={(event) => (event.target.value === 'money' ? router.push(labHref.runs('money')) : change({ type: event.target.value }))} aria-label="Kind" className={FIELD}>
              <option value="">Every kind</option>
              {TYPES.map((t) => <option key={t} value={t}>{TYPE_WORDS[t]}</option>)}
            </select>
            <select value={filter.state} onChange={(event) => change({ state: event.target.value })} aria-label="State" className={FIELD}>
              <option value="">Every state</option>
              {ROW_STATES.map((s) => <option key={s} value={s}>{RUN_STATE_WORDS[s]}</option>)}
            </select>
            <label className="inline-flex min-h-11 items-center gap-2 text-body-sm text-content-primary"><input type="checkbox" checked={filter.kept} onChange={(event) => change({ kept: event.target.checked })} className="h-4 w-4 accent-[var(--accent)]" />Kept only</label>
          </div>
          <p role="status" className="pt-3 text-caption text-content-muted">{busy ? 'Reading' : `${count(read.total)} ${read.total === 1 ? 'run' : 'runs'}, the newest first`}</p>
          {problem ? <PromptPanel surface="inline" compact status="error" statusLabel="Error" title="Your runs did not load" description={problem} actions={<button type="button" onClick={() => void load(filter, null)} className={buttonClass({ variant: 'secondary', size: 'sm' })}>Try again</button>} />
            : nothing ? <PromptPanel surface="inline" compact status="empty" statusLabel="Empty" title="No question matches" actions={<button type="button" onClick={() => change(NONE)} className={buttonClass({ variant: 'secondary', size: 'sm' })}>Clear filters</button>} />
              : <ul>{read.items.map((row) => <QuestionRowLine key={`${row.run_id}`} row={row} />)}</ul>}
          {read.next_cursor && !problem ? <button type="button" onClick={() => void load(filter, read.next_cursor)} aria-disabled={busy || undefined} className={`${buttonClass({ variant: 'secondary', size: 'sm' })} mt-3`}>Show more</button> : null}
        </section>
      )}
      <p className="text-caption text-content-muted">{LAB.past}</p>
    </div>
  )
}
