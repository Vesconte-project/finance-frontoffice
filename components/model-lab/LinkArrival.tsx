'use client'

import Link from 'next/link'
import { useCallback, useEffect, useRef, useState } from 'react'
import Composer, { type ComposerInitial } from '@/components/model-lab/Composer'
import ComposerSkeleton from '@/components/model-lab/composer/ComposerSkeleton'
import Problem, { waitText } from '@/components/model-lab/Problem'
import { buttonClass } from '@/components/ui/Button'
import StatePrompt from '@/components/ui/StatePrompt'
import type { Capabilities } from '@/lib/model-lab/capabilities'
import { labFetch } from '@/lib/model-lab/client'
import { ModelLabError, type Draft, type Plan, type Quota } from '@/lib/model-lab/contract'
import { dropArrival, dropWaiting, keepArrival, readArrivals, type LinkOutcome, type LinkRefusalReason, type RefusedLink, type StoredArrival } from '@/lib/model-lab/draft-link'
import { labHref } from '@/lib/model-lab/ia'
import type { SettingsCatalogue } from '@/lib/model-lab/settings'
import type { ActionStateId } from '@/lib/state-copy'

type Props = {
  /** Who is reading: another person's test in the same tab is never shown. */
  reader: string
  capabilities: Capabilities
  plan: Plan
  quota: Quota
  settings: SettingsCatalogue | null
}

type View =
  | Readonly<{ kind: 'opening' }>
  | Readonly<{ kind: 'none' }>
  /** Another link was opened over the test this tab holds. */
  | Readonly<{ kind: 'second'; link: string; current: StoredArrival }>
  | Readonly<{ kind: 'refused'; refusal: RefusedLink; current: StoredArrival | null }>
  | Readonly<{ kind: 'failed'; error: ModelLabError; link: string }>
  | Readonly<{ kind: 'open'; arrival: StoredArrival; initial: ComposerInitial }>

const REFUSED: Readonly<Record<LinkRefusalReason, ActionStateId>> = {
  link_damaged: 'lab.composer.link.damaged',
  link_out_of_date: 'lab.composer.link.out-of-date',
  unknown_symbol: 'lab.composer.link.unknown-symbol',
  too_many_tests: 'lab.composer.link.too-many-tests',
}

const opened = (arrival: StoredArrival, start: Draft): View => ({ kind: 'open', arrival, initial: { start, listName: arrival.list ?? null, origin: { kind: 'link' }, context: null } })

/**
 * `/lab/new/money?from=link`: the test this tab was handed (`lib/model-lab/draft-link.ts`). The link is read
 * by the platform, once, and the composer is drawn only with its whole answer. A second link waits for
 * the reader's word, and the reader's changes outlive a reload.
 */
export default function LinkArrival({ reader, capabilities, plan, quota, settings }: Props) {
  const [view, setView] = useState<View>({ kind: 'opening' })
  const request = useRef<AbortController | null>(null)
  const root = useRef<HTMLDivElement>(null)
  /** The view that follows a press takes the focus the pressed button had. */
  const pressed = useRef(false)

  const open = useCallback(
    (link: string, lost = false) => {
      request.current?.abort()
      const controller = new AbortController()
      request.current = controller
      setView({ kind: 'opening' })
      labFetch<LinkOutcome>('drafts/open', { method: 'POST', body: { link }, signal: controller.signal }).then(
        (outcome) => {
          if (controller.signal.aborted) return
          const { current, waiting } = readArrivals(sessionStorage, reader, Date.now())
          if (waiting?.link === link) dropWaiting(sessionStorage)
          if (outcome.outcome === 'ready') {
            const arrival: StoredArrival = { link, at: Date.now(), userId: reader, edited: null, ...(lost ? { lost } : {}) }
            // Said once: the next visit finds the link's own test and no changes.
            keepArrival(sessionStorage, { ...arrival, lost: undefined })
            setView(opened(arrival, outcome.draft))
            return
          }
          // A refused link is not a test this tab holds; one left with the reader's changes still is.
          const kept = current && (current.link !== link || current.edited) ? current : null
          if (!kept) dropArrival(sessionStorage)
          setView({ kind: 'refused', refusal: outcome, current: kept })
        },
        (error: unknown) => {
          if (!controller.signal.aborted) setView({ kind: 'failed', error: error instanceof ModelLabError ? error : new ModelLabError('upstream'), link })
        }
      )
    },
    [reader]
  )

  const show = useCallback((current: StoredArrival) => (current.edited ? setView(opened(current, current.edited)) : open(current.link, current.lost)), [open])

  useEffect(() => {
    // After the first paint: what the tab holds is not known to the server that drew it.
    const frame = requestAnimationFrame(() => {
      let held: ReturnType<typeof readArrivals> = { current: null, waiting: null }
      try {
        held = readArrivals(sessionStorage, reader, Date.now())
      } catch {
        /* the browser keeps nothing for this site */
      }
      const { current, waiting } = held
      if (waiting && current) setView({ kind: 'second', link: waiting.link, current })
      else if (waiting) open(waiting.link)
      else if (current) show(current)
      else setView({ kind: 'none' })
    })
    return () => {
      cancelAnimationFrame(frame)
      request.current?.abort()
    }
  }, [reader, open, show])

  useEffect(() => {
    if (!pressed.current || view.kind === 'opening') return
    pressed.current = false
    root.current?.focus()
  }, [view])

  const press = (act: () => void) => {
    pressed.current = true
    act()
  }
  const blank = (label: string, variant: 'primary' | 'ghost' = 'primary') => <Link href={labHref.newThesis()} className={buttonClass({ variant })}>{label}</Link>

  return (
    // Nothing of a prepared test goes to the usage statistics, from any of its views.
    <div ref={root} tabIndex={-1} className="space-y-6 focus:outline-none" data-analytics-ignore="" data-link-arrival={view.kind}>
      {view.kind === 'opening' ? (
        <div className="space-y-6" aria-busy="true">
          <span className="sr-only" role="status">Opening the test</span>
          <ComposerSkeleton />
        </div>
      ) : view.kind === 'none' ? (
        <StatePrompt id="lab.composer.link.none" actions={(copy) => blank(copy.primary)} />
      ) : view.kind === 'second' ? (
        <StatePrompt
          id="lab.composer.link.second"
          headingLevel="h2"
          params={{ name: view.current.edited ? 'your changed test' : 'the one in this tab' }}
          actions={(copy) => (
            <>
              <button type="button" className={buttonClass()} onClick={() => press(() => open(view.link))}>{copy.primary}</button>
              <button
                type="button"
                className={buttonClass({ variant: 'secondary' })}
                onClick={() =>
                  press(() => {
                    dropWaiting(sessionStorage)
                    show(view.current)
                  })
                }
              >
                {copy.secondary}
              </button>
            </>
          )}
        />
      ) : view.kind === 'refused' ? (
        <StatePrompt
          id={REFUSED[view.refusal.reason]}
          params={view.refusal.reason === 'unknown_symbol' ? { count: tickersText(view.refusal.count) } : undefined}
          actions={(copy) => {
            const { current } = view
            return current ? <button type="button" className={buttonClass()} onClick={() => press(() => show(current))}>{copy.secondary}</button> : blank(copy.primary)
          }}
        />
      ) : view.kind === 'failed' ? (
        view.error.code === 'unauthenticated' || view.error.code === 'forbidden' ? (
          <Problem error={view.error} back={{ href: labHref.newThesis(), label: 'Start blank' }} />
        ) : (
          <StatePrompt
            id="lab.composer.link.failed"
            params={{ wait: waitText(view.error.retryAfter) }}
            actions={(copy) => (
              <>
                <button type="button" className={buttonClass()} onClick={() => press(() => open(view.link))}>{copy.primary}</button>
                {blank(copy.secondary!, 'ghost')}
              </>
            )}
          />
        )
      ) : (
        <>
          {view.arrival.edited ? (
            <p className="flex flex-wrap items-baseline gap-x-3 text-body-sm text-content-primary" role="status" data-link-kept="">
              Your changes were kept.
              <button type="button" className="min-h-6 cursor-pointer text-content-primary underline decoration-[var(--line-strong)] underline-offset-4 focus-visible:outline-2 focus-visible:outline-[var(--accent)]" onClick={() => press(() => open(view.arrival.link))}>
                Start over
              </button>
            </p>
          ) : view.arrival.lost ? (
            <p className="text-body-sm text-content-primary" role="status" data-link-kept="lost">Your changes were not kept. This is the test as it was prepared.</p>
          ) : null}
          <Composer
            initial={view.initial}
            capabilities={capabilities}
            plan={plan}
            quota={quota}
            settings={settings}
            draftLink
            // Back at what this visit opened with: the link's own test, or the changes it was reopened with.
            onDraft={(draft, list) => keepArrival(sessionStorage, { ...view.arrival, at: Date.now(), ...(draft ? { edited: draft, list: list ?? undefined } : {}), lost: undefined })}
            onRun={() => dropArrival(sessionStorage)}
          />
        </>
      )}
    </div>
  )
}

const tickersText = (count: number | null) => (count === null ? 'Some tickers' : count === 1 ? '1 ticker' : `${count} tickers`)
