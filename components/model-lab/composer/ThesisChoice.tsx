'use client'

import { useEffect, useId, useState } from 'react'
import { buttonClass } from '@/components/ui/Button'
import Select from '@/components/ui/Select'
import StatePrompt from '@/components/ui/StatePrompt'
import { labFetch } from '@/lib/model-lab/client'
import { ModelLabError, type ThesisDetail, type ThesisSummary } from '@/lib/model-lab/contract'
import { unreadContext, type ThesisContext } from '@/lib/model-lab/theses'
import { cn } from '@/lib/utils'

type Choice = 'new' | 'add' | null
type Theses = readonly ThesisSummary[] | 'loading' | 'failed'
type Landing = Readonly<{ context: ThesisContext; title: string | null }>

const listOf = (theses: Theses) => (typeof theses === 'string' ? null : theses)

/**
 * Where a prepared test lands: a new thesis, or one of the reader's own, whose count of runs and
 * variants it then joins. Nothing is chosen for the reader; with no thesis yet there is nothing
 * to choose. `asked` false (every other way into the composer) reads nothing.
 */
export function useThesisChoice(asked: boolean) {
  const [theses, setTheses] = useState<Theses>('loading')
  const [attempt, setAttempt] = useState(0)
  const [choice, setChoice] = useState<Choice>(null)
  const [picked, setPicked] = useState<string | null>(null)
  /** A new reading of the list no longer had a thesis that was picked. */
  const [lost, setLost] = useState(false)
  const [landings, setLandings] = useState<Readonly<Record<string, Landing>>>({})
  const list = listOf(theses)
  useEffect(() => {
    if (!asked) return
    let live = true
    labFetch<{ theses: readonly ThesisSummary[] }>('theses').then(
      (read) => { if (live) setTheses(read.theses) },
      () => { if (live) setTheses('failed') }
    )
    return () => { live = false }
  }, [asked, attempt])
  const missing = async (id: string) => {
    const read = await labFetch<{ theses: readonly ThesisSummary[] }>('theses').catch(() => null)
    if (!read || read.theses.some((t) => t.id === id)) return false
    setTheses(read.theses)
    setLost(true)
    return true
  }
  /** The thesis picked is no longer the reader's: another is to be chosen. */
  const gone = picked !== null && list !== null && !list.some((t) => t.id === picked)
  const thesisId = choice === 'add' && !gone ? picked : null
  const landing = thesisId ? landings[thesisId] ?? null : null
  useEffect(() => {
    if (!thesisId || landing) return
    let live = true
    const keep = (read: Landing) => { if (live) setLandings((known) => ({ ...known, [thesisId]: read })) }
    labFetch<ThesisDetail>(`theses/${encodeURIComponent(thesisId)}`).then(
      (detail) => keep({ context: detail.context ?? unreadContext(), title: detail.summary.statement }),
      async (error) => {
        if (!live) return
        if (error instanceof ModelLabError && error.code === 'not-found' && (await missing(thesisId))) return
        keep({ context: unreadContext(), title: null })
      }
    )
    return () => { live = false }
  }, [thesisId, landing])
  const none = list?.length === 0 && !lost
  return {
    theses,
    choice,
    setChoice,
    picked: gone ? null : picked,
    setPicked,
    gone,
    /** After an answer that something is not there: reads the list again, and says whether it is this thesis. */
    missing,
    retry: () => {
      setTheses('loading')
      setAttempt((n) => n + 1)
    },
    /** The reader's theses are read, and there is something to choose. */
    offered: asked && !none,
    /** The draft may run: a new thesis, or one picked by name. */
    made: !asked || none || choice === 'new' || thesisId !== null,
    thesisId,
    landing,
  }
}

const OPTION = 'flex min-h-11 cursor-pointer items-center gap-2 rounded-md border px-3 text-sm font-medium text-content-primary has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--accent)] sm:px-4'

export default function ThesisChoice({ state }: { state: ReturnType<typeof useThesisChoice> }) {
  const name = useId()
  const { theses, choice, picked } = state
  const list = listOf(theses)
  return (
    <fieldset className="min-w-0 space-y-3" data-thesis-choice="">
      <legend className="text-card-title text-content-primary">Thesis</legend>
      <div className="grid grid-cols-2 gap-2">
        {([['new', 'New thesis'], ['add', 'Add to']] as const).map(([key, label]) => {
          const chosen = choice === key
          const off = key === 'add' && !list
          return (
            <label key={key} className={cn(OPTION, chosen ? 'border-[var(--accent)] bg-[var(--surface-soft)]' : 'border-[var(--line)] bg-[var(--surface)] hover:border-[var(--line-strong)]', off && 'cursor-not-allowed border-dashed')}>
              <input type="radio" name={name} value={key} checked={chosen} disabled={off} onChange={() => state.setChoice(key)} className="sr-only" />
              <span aria-hidden="true" className={cn('inline-block h-3.5 w-3.5 shrink-0 rounded-full border', chosen ? 'border-[var(--accent)] bg-[radial-gradient(var(--accent)_45%,transparent_50%)]' : 'border-[var(--line-strong)]')} />
              {label}
            </label>
          )
        })}
      </div>
      {choice === 'add' && list ? (
        <Select aria-label="Add to" value={picked ?? ''} onChange={(event) => state.setPicked(event.target.value || null)}>
          <option value="">Choose a thesis</option>
          {list.map((t) => <option key={t.id} value={t.id}>{t.statement}</option>)}
        </Select>
      ) : null}
      {choice === 'add' && (state.gone || list?.length === 0) ? <p role="status" className="text-caption text-content-primary">That thesis is not in your Model Lab. {list?.length ? 'Choose another.' : 'Choose New thesis.'}</p> : null}
      {theses === 'failed' ? (
        <StatePrompt id="lab.composer.theses.failed" actions={(copy) => <button type="button" onClick={state.retry} className={buttonClass({ size: 'sm' })}>{copy.primary}</button>} />
      ) : null}
    </fieldset>
  )
}
