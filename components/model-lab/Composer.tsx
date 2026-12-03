'use client'

import Link from 'next/link'
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import Card from '@/components/ui/Card'
import Dialog from '@/components/ui/Dialog'
import DepthSwitch from '@/components/model-lab/DepthSwitch'
import PromptPanel from '@/components/ui/PromptPanel'
import SegmentedControl from '@/components/ui/SegmentedControl'
import { buttonClass } from '@/components/ui/Button'
import ParamEditor from '@/components/model-lab/ParamEditor'
import SentenceBuilder from '@/components/model-lab/SentenceBuilder'
import StockPicker from '@/components/model-lab/StockPicker'
import { AllowanceBar, FindingList, FindingMark, FindingStatus, PriceBars, QuoteSkeleton, WhatRuns } from '@/components/model-lab/composer/TestQuote'
import RunPreview from '@/components/model-lab/composer/RunPreview'
import { Section, Tag } from '@/components/model-lab/ui'
import { waitText } from '@/components/model-lab/Problem'
import { cn } from '@/lib/utils'
import { ModelLabError, type Draft, type ParamValue, type Plan, type Quota, type Quote, type Rigor, type Run } from '@/lib/model-lab/contract'
import { labFetch, newIdempotencyKey } from '@/lib/model-lab/client'
import { amountText, keepsIdempotencyKey, refusalAction, refusalStateId, type RefusalAction } from '@/lib/model-lab/composer-view'
import { formatDay } from '@/lib/format-date'
import { stateCopy } from '@/lib/state-copy'
import {
  DEFAULT_FAMILIES,
  FAMILIES,
  LAYERS,
  defaultValues,
  shownParams,
  type Depth,
  type Layer,
} from '@/lib/model-lab/params'
import { describeThesis, optionText, UNIVERSE_OPTIONS, type ThesisSentence } from '@/lib/model-lab/thesis-sentence'
import { labHref, RUN } from '@/lib/model-lab/ia'

/** Settings the sentence already decides; the sections below never repeat them. */
const SENTENCE_IDS = new Set(['horizon', 'label', 'gain', 'loss', 'regime', 'bench'])
const LAYER_ORDER: readonly Layer[] = ['data', 'model', 'signal', 'backtest']
const RIGORS = ['quick', 'standard', 'thorough'] as const satisfies readonly Rigor[]
const RIGOR: Readonly<Record<Rigor, { label: string; title: string; line: string }>> = {
  quick: { label: 'Quick', title: 'Fewer checks, the cheapest', line: 'Fewer periods and checks. The cheapest, and the roughest answer.' },
  standard: { label: 'Standard', title: 'The usual checks', line: 'The usual periods and checks.' },
  thorough: { label: 'Thorough', title: 'More periods and checks, the most expensive', line: 'More periods and more checks. It costs the most.' },
}
const QUOTE_DELAY_MS = 400
/** The run block's heading and its one primary action, in the Lab's noun (`lib/model-lab/ia.ts`). */
const SUMMARY = `Your ${RUN.one}`
const START = `Start ${RUN.one}`
/** Where the sticky "Your run" column sits below the header, in px (`lg:top-24`). */
const STICKY_TOP = 96

export type ComposerInitial = Readonly<{
  sentence: ThesisSentence
  assets: readonly string[]
  thesisId: string | null
  /** The earlier run whose trained model is reused; model settings are then fixed. */
  reuse: Readonly<{ testId: string }> | null
  mode: 'new' | 'again' | 'edit'
}>

type ComposerProps = {
  initial: ComposerInitial
  depth: Depth
  isAdmin: boolean
  /** Quotes and runs are Pro routes: on Free the composer shows what a run is and where it opens. */
  plan: Plan
  quota: Quota
}

type QuoteState = 'idle' | 'loading' | 'ready' | 'failed'

/**
 * "Test a thesis": the idea as one sentence, the stocks and how careful, the
 * settings by depth (the Detail switch heads them, FV-29), and beside them the
 * run: what it makes, what it costs, the allowance it comes out of (beside Run,
 * where it is spent) and what must change before it can start. Every state is a PromptPanel with the catalog's words
 * (`lab.composer.*`): inline in the block it concerns, a dialog only right after
 * Run was refused.
 */
export default function Composer({ initial, depth, isAdmin, plan, quota }: ComposerProps) {
  const router = useRouter()
  const [sentence, setSentence] = useState<ThesisSentence>(initial.sentence)
  const [assets, setAssets] = useState<string[]>([...initial.assets])
  const [rigor, setRigor] = useState<Rigor>('standard')
  const [values, setValues] = useState<Record<string, ParamValue[]>>(() => defaultValues())
  const [several, setSeveral] = useState<ReadonlySet<string>>(new Set())
  const [families, setFamilies] = useState<string[]>([...DEFAULT_FAMILIES])
  const [diagnostics, setDiagnostics] = useState({ scout: false, decay: true, robust: true, lookahead: true })
  const [register, setRegister] = useState(false)

  const [quote, setQuote] = useState<Quote | null>(null)
  const [quoteState, setQuoteState] = useState<QuoteState>('idle')
  const [quoteAttempt, setQuoteAttempt] = useState(0)
  const [sending, setSending] = useState(false)
  const [refusal, setRefusal] = useState<ModelLabError | null>(null)
  /** The server's requested wait (Retry-After) after a refused run: when it ends (ms since the epoch) and how long it was. */
  const [wait, setWait] = useState<Wait | null>(null)
  const waitLeft = useSecondsLeft(wait)
  const keyRef = useRef<{ draft: string; key: string } | null>(null)
  const runRef = useRef<HTMLButtonElement>(null)
  const stockInputRef = useRef<HTMLInputElement>(null)
  const statusRef = useRef<HTMLParagraphElement>(null)
  const asideRef = useRef<HTMLElement>(null)
  const summaryHeadingRef = useRef<HTMLHeadingElement>(null)
  /** Where focus goes when the refusal dialog closes: Run, or what Run waits for while it is off. */
  const returnRef = useRef<HTMLElement | null>(null)
  const [stickyTop, setStickyTop] = useState(STICKY_TOP)
  const statusId = useId()
  const dialogId = useId()

  const reuse = initial.reuse
  const free = plan === 'free'
  const noStocks = sentence.universe === 'picks' && assets.length === 0
  const quoteNeeded = !free && !noStocks

  const draft: Draft = useMemo(
    () => ({
      sentence,
      assets: sentence.universe === 'picks' ? assets : [],
      rigor,
      values: {
        ...values,
        horizon: [...sentence.horizons],
        label: [sentence.does],
        gain: [...sentence.gains],
        loss: [...sentence.losses],
        regime: [sentence.condition],
        bench: [sentence.benchmark],
      },
      families,
      diagnostics,
      reuseTestId: reuse?.testId ?? null,
      thesisId: initial.mode === 'new' ? null : initial.thesisId,
      registerCandidate: isAdmin && depth === 'lab' && register,
    }),
    [sentence, assets, rigor, values, families, diagnostics, reuse, initial.mode, initial.thesisId, isAdmin, depth, register]
  )
  const draftJson = JSON.stringify(draft)

  useEffect(() => {
    if (!quoteNeeded) return
    const controller = new AbortController()
    const timer = setTimeout(() => {
      setQuoteState('loading')
      labFetch<Quote>('quotes', { method: 'POST', body: JSON.parse(draftJson) as Draft, signal: controller.signal })
        .then((next) => {
          setQuote(next)
          setQuoteState('ready')
        })
        .catch((error: unknown) => {
          if (error instanceof DOMException && error.name === 'AbortError') return
          setQuoteState('failed')
        })
    }, QUOTE_DELAY_MS)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [draftJson, quoteNeeded, quoteAttempt])

  // The column sticks beside the settings. Taller than the screen, it scrolls until its foot
  // (the checks and Run) is in view and sticks there, so Run never leaves the screen.
  useLayoutEffect(() => {
    const aside = asideRef.current
    if (!aside || typeof ResizeObserver === 'undefined') return
    const measure = () => setStickyTop(Math.min(STICKY_TOP, window.innerHeight - aside.offsetHeight - 16))
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(aside)
    window.addEventListener('resize', measure)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [])

  function setParam(id: string, next: ParamValue[]) {
    setValues((current) => ({ ...current, [id]: next }))
  }

  function setSeveralFor(id: string, on: boolean) {
    setSeveral((current) => {
      const next = new Set(current)
      if (on) next.add(id)
      else next.delete(id)
      return next
    })
  }

  function applyFix(key: string) {
    if (key === 'dropGrowth') setFamilies((current) => current.filter((f) => f !== 'Growth'))
    else if (key === 'moreHistory') setParam('history', [5])
    else if (key === 'quick') setRigor('quick')
    // The fix button goes with its finding; the reader lands on the new status.
    requestAnimationFrame(() => statusRef.current?.focus())
  }

  function focusStocks() {
    const input = stockInputRef.current
    if (!input) return
    input.scrollIntoView({ block: 'center', behavior: 'smooth' })
    input.focus({ preventScroll: true })
  }

  async function submit() {
    if (!quote || quoteState !== 'ready' || quote.findings.some((f) => f.severity === 'block') || noStocks || free || sending) return
    // Run waits out the server's Retry-After as the dialog's Try again does.
    if (wait !== null && Date.now() < wait.at) return
    if (!keyRef.current || keyRef.current.draft !== draftJson) keyRef.current = { draft: draftJson, key: newIdempotencyKey() }
    setSending(true)
    setRefusal(null)
    try {
      const run = await labFetch<Run>('runs', { method: 'POST', body: draft, idempotencyKey: keyRef.current.key })
      router.push(labHref.run(run.id))
    } catch (error) {
      const failure = error instanceof ModelLabError ? error : new ModelLabError('upstream')
      if (!keepsIdempotencyKey(failure.code)) keyRef.current = null
      // The allowance or the plan changed under the reader: read them again and price
      // the run again, so neither the meter nor the checks offer what was just refused.
      if (failure.code === 'quota' || failure.code === 'forbidden') {
        router.refresh()
        // Run is off from now until the new price is in, not only once the request starts.
        setQuoteState('loading')
        setQuoteAttempt((n) => n + 1)
      }
      const seconds = refusalAction(failure) === 'retry' ? failure.retryAfter : null
      setWait(seconds !== null && seconds > 0 ? { at: Date.now() + seconds * 1000, seconds } : null)
      setRefusal(failure)
      setSending(false)
    }
  }

  function closeRefusal() {
    const run = runRef.current
    // While the run is priced again Run is disabled and cannot take focus: the status
    // line (or the block's heading) that says what it waits for takes it instead. While
    // a retry is being sent Run stays focusable (aria-disabled, "Starting…"), so a retry
    // from the dialog lands on it rather than on a status that still reads "Ready to run".
    returnRef.current = run && !run.disabled ? run : statusRef.current ?? summaryHeadingRef.current
    setRefusal(null)
  }

  function onRefusalAction(action: RefusalAction) {
    closeRefusal()
    if (action === 'retry') void submit()
    else if (action === 'review') requestAnimationFrame(() => statusRef.current?.focus())
  }

  const blocked = quote?.findings.some((f) => f.severity === 'block') ?? false
  const canSubmit = quoteNeeded && quoteState === 'ready' && quote !== null && !blocked && !sending
  // Ready, but inside the server's wait: Run stays focusable and counts down instead of sending.
  const holding = canSubmit && waitLeft > 0
  const title = initial.mode === 'edit' ? 'Edit thesis' : initial.mode === 'again' ? 'Test again' : 'Test a new thesis'
  const shownQuote = quoteNeeded && quoteState !== 'failed' ? quote : null

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="min-w-0 space-y-6">
        {/* The detail switch heads the settings it changes (FV-29). */}
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <h1 className="text-page-title text-content-primary">{title}</h1>
            {reuse ? <Tag>Trained model reused</Tag> : null}
          </div>
          <DepthSwitch depth={depth} lab={isAdmin} />
        </div>

        <Section title="Your thesis">
          {reuse ? <ReuseCard sentence={sentence} /> : <SentenceBuilder sentence={sentence} onChange={setSentence} />}
        </Section>

        {sentence.universe === 'picks' ? (
          <Section title="Your stocks">
            <StockPicker value={assets} onChange={setAssets} inputRef={stockInputRef} onAddRequest={focusStocks} />
          </Section>
        ) : (
          <p className="text-body-sm text-content-muted">Testing on {optionText(UNIVERSE_OPTIONS, sentence.universe)}.</p>
        )}

        <Section title="How careful">
          <div className="space-y-3">
            <SegmentedControl options={RIGORS} optionDetails={RIGOR} value={rigor} onChange={setRigor} ariaLabel="How careful" fill />
            <p className="text-body-sm text-content-muted" aria-live="polite">{RIGOR[rigor].line}</p>
          </div>
        </Section>

        {depth !== 'guided'
          ? LAYER_ORDER.filter((layer) => !(reuse && (layer === 'data' || layer === 'model'))).map((layer) => {
              const params = shownParams(layer, depth, draft.values).filter((p) => !SENTENCE_IDS.has(p.id))
              const showFamilies = layer === 'data' && !reuse
              if (params.length === 0 && !showFamilies) return null
              return (
                <Section key={layer} title={LAYERS[layer].name} aside={LAYERS[layer].tag}>
                  {showFamilies ? (
                    <fieldset className="border-b border-[var(--line)] pb-4">
                      <legend className="text-card-title text-content-primary">Signal families</legend>
                      <ul className="mt-2 flex flex-wrap gap-2">
                        {FAMILIES.map((family) => {
                          const on = families.includes(family)
                          return (
                            <li key={family}>
                              <button
                                type="button"
                                aria-pressed={on}
                                onClick={() => setFamilies((current) => (on ? current.filter((f) => f !== family) : [...current, family]))}
                                className={cn(
                                  'min-h-11 cursor-pointer rounded-md border px-3 text-sm text-content-primary focus-visible:outline-2 focus-visible:outline-[var(--accent)]',
                                  on ? 'border-[var(--accent)] bg-[var(--surface-soft)]' : 'border-[var(--line)] bg-[var(--surface)]'
                                )}
                              >
                                {family}
                              </button>
                            </li>
                          )
                        })}
                      </ul>
                    </fieldset>
                  ) : null}
                  {params.map((p) => (
                    <ParamEditor
                      key={p.id}
                      param={p}
                      values={draft.values[p.id] ?? []}
                      several={several.has(p.id)}
                      onChange={(next) => setParam(p.id, next)}
                      onSeveral={(on) => setSeveralFor(p.id, on)}
                    />
                  ))}
                </Section>
              )
            })
          : null}

        {depth === 'lab' ? (
          <Section title="Extra checks">
            <ul className="space-y-1">
              {([['scout', 'Scout the signals first'], ['decay', 'Report if the model is fading'], ['robust', 'Robustness checks'], ['lookahead', 'Look-ahead check']] as const).map(([key, label]) => (
                <li key={key}>
                  <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm text-content-primary">
                    <input
                      type="checkbox"
                      checked={diagnostics[key]}
                      onChange={(event) => setDiagnostics((current) => ({ ...current, [key]: event.target.checked }))}
                      className="h-4 w-4 cursor-pointer accent-[var(--accent)]"
                    />
                    {label}
                  </label>
                </li>
              ))}
              {isAdmin ? (
                <li>
                  <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm text-content-primary">
                    <input type="checkbox" checked={register} onChange={(event) => setRegister(event.target.checked)} className="h-4 w-4 cursor-pointer accent-[var(--accent)]" />
                    Register the result as a candidate
                  </label>
                </li>
              ) : null}
            </ul>
          </Section>
        ) : null}
      </div>

      <aside
        ref={asideRef}
        aria-label={SUMMARY}
        data-sticky-top={stickyTop}
        style={{ ['--composer-sticky-top' as never]: `${stickyTop}px` }}
        className="min-w-0 lg:sticky lg:top-[var(--composer-sticky-top)] lg:self-start"
      >
        <Card padding="md" className="space-y-5">
          <div>
            <h2 ref={summaryHeadingRef} tabIndex={-1} className="text-card-title text-content-primary">{SUMMARY}</h2>
            <p className="mt-2 font-[var(--font-display)] text-base leading-snug text-content-primary" aria-live="polite">
              {describeThesis(sentence)}.
            </p>
          </div>

          {free ? (
            <ProGate />
          ) : noStocks ? (
            <p className="flex items-center gap-2 border-t border-[var(--line)] pt-4 text-sm font-medium text-content-primary" id={statusId} data-composer-status="no-stocks">
              <FindingMark severity="block" size="sm" />
              Stocks needed
              {/* Beside the list on desktop its own prompt has the action; on phones Your run sits far below it. */}
              <button type="button" onClick={focusStocks} className={cn(buttonClass({ variant: 'secondary', size: 'sm' }), 'ml-auto lg:hidden')}>Add a stock</button>
            </p>
          ) : quoteState === 'failed' ? (
            <QuoteFailed onRetry={() => setQuoteAttempt((n) => n + 1)} />
          ) : (
            <div className={cn('space-y-5 border-t border-[var(--line)] pt-4', quoteState === 'loading' && shownQuote && 'opacity-60')} aria-busy={quoteState !== 'ready'}>
              {shownQuote ? (
                <>
                  <WhatRuns quote={shownQuote} reuse={reuse !== null} />
                  <PriceBars quote={shownQuote} />
                </>
              ) : (
                <QuoteSkeleton />
              )}
              {shownQuote ? (
                <div className="space-y-3 border-t border-[var(--line)] pt-4" aria-live="polite">
                  <FindingStatus findings={shownQuote.findings} statusRef={statusRef} id={statusId} />
                  <FindingList findings={shownQuote.findings} onFix={applyFix} />
                </div>
              ) : null}
            </div>
          )}

          {free ? null : (
            <div className="space-y-4 border-t border-[var(--line)] pt-4" data-composer-spend="">
              {/* The balance sits where it is spent, right above Run (FV-29). */}
              <AllowanceBar quota={quota} total={shownQuote ? shownQuote.total : null} />
              <button
                ref={runRef}
                type="button"
                onClick={submit}
                disabled={!canSubmit && !sending}
                aria-disabled={sending || holding ? true : undefined}
                // While the run is sent, the checks' "Ready to run" no longer describes it.
                aria-describedby={sending ? undefined : statusId}
                className={cn(buttonClass({ size: 'md' }), 'w-full disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:cursor-progress aria-disabled:opacity-50')}
              >
                {sending ? 'Starting…' : shownQuote ? `${START} · ${amountText(shownQuote.total, shownQuote.unit)}` : START}
                {holding ? <span aria-hidden="true" className="font-mono tabular-nums">&nbsp;· {clockText(waitLeft)}</span> : null}
              </button>
            </div>
          )}
          <p className="text-caption text-content-muted">Runs on past data. It does not say what will happen next.</p>
        </Card>
      </aside>

      <RefusalDialog
        refusal={refusal}
        waitLeft={waitLeft}
        periodEnd={quota.periodEndsAt}
        id={dialogId}
        returnFocusRef={returnRef}
        onClose={closeRefusal}
        onAction={onRefusalAction}
      />
    </div>
  )
}

/** A reused trained model: the thesis as it was, and which parts can still change. */
function ReuseCard({ sentence }: { sentence: ThesisSentence }) {
  const parts: readonly (readonly [Layer, boolean])[] = [['data', true], ['model', true], ['signal', false], ['backtest', false]]
  return (
    <div className="space-y-4">
      <p className="font-[var(--font-display)] text-[1.35rem] leading-snug text-content-primary">{describeThesis(sentence)}.</p>
      <ul className="grid gap-2 sm:grid-cols-4" aria-label={`What this ${RUN.one} can change`}>
        {parts.map(([layer, fixed]) => (
          <li
            key={layer}
            data-fixed={fixed ? '' : undefined}
            className={cn(
              'flex flex-col gap-0.5 rounded-md border px-3 py-2 text-sm text-content-primary',
              fixed ? 'border-dashed border-[var(--line-strong)] bg-[var(--surface-soft)]' : 'border-[var(--line)]'
            )}
          >
            <span>{LAYERS[layer].name}</span>
            <span className="text-caption text-content-muted">{fixed ? 'As trained' : 'Can change'}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** On Free: the run block a Pro reader sees, made up and blurred, under the prompt that opens it. */
function ProGate() {
  const copy = stateCopy('lab.composer.pro')
  return (
    <PromptPanel
      surface={copy.surface}
      status={copy.status}
      statusLabel={copy.statusLabel}
      title={copy.title}
      description={copy.description}
      preview={<RunPreview />}
      actions={<Link href="/pricing" className={buttonClass({ size: 'sm' })}>{copy.primary}</Link>}
    />
  )
}

function QuoteFailed({ onRetry }: { onRetry: () => void }) {
  const copy = stateCopy('lab.composer.quote.failed')
  return (
    <PromptPanel
      surface={copy.surface}
      status={copy.status}
      statusLabel={copy.statusLabel}
      title={copy.title}
      description={copy.description}
      actions={<button type="button" onClick={onRetry} className={buttonClass({ size: 'sm' })}>{copy.primary}</button>}
    />
  )
}

const ACTION_HREF: Readonly<Partial<Record<RefusalAction, string>>> = {
  plans: '/pricing',
  plan: '/account/plan',
  theses: labHref.home(),
  'sign-in': `/sign-in?redirect_url=${encodeURIComponent(labHref.newThesis())}`,
}

type Wait = Readonly<{ at: number; seconds: number }>

/** "0:28", "1:30": what is left of the server's wait, on Run and on the dialog's retry. */
function clockText(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

/** Seconds left of the server's wait, ticking until it is over; never more than the server asked for. */
function useSecondsLeft(wait: Wait | null): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (wait === null) return
    const tick = () => {
      const at = Date.now()
      setNow(at)
      // Over: stop ticking (the timers are set before the first tick runs).
      if (at >= wait.at) clearInterval(timer)
    }
    const first = setTimeout(tick, 0)
    const timer = setInterval(tick, 250)
    return () => {
      clearTimeout(first)
      clearInterval(timer)
    }
  }, [wait])
  if (wait === null) return 0
  return Math.max(0, Math.min(Math.ceil(wait.seconds), Math.ceil((wait.at - now) / 1000)))
}

/** Right after Run: why the run was refused, that nothing was charged, and one way on. */
function RefusalDialog({
  refusal,
  waitLeft,
  periodEnd,
  id,
  returnFocusRef,
  onClose,
  onAction,
}: {
  refusal: ModelLabError | null
  /** Seconds left of the server's wait (Retry-After); 0 when there is none. */
  waitLeft: number
  periodEnd: string | null
  id: string
  returnFocusRef: React.RefObject<HTMLElement | null>
  onClose: () => void
  onAction: (action: RefusalAction) => void
}) {
  const primaryRef = useRef<HTMLElement>(null)
  const renews = formatDay(periodEnd)
  const shown = refusal ?? new ModelLabError('upstream')
  const copy = stateCopy(refusalStateId(shown, renews), {
    wait: shown.code === 'quota' ? `on ${renews ?? ''}` : waitText(shown.retryAfter),
  })
  const action = refusalAction(shown)
  const href = ACTION_HREF[action]
  // The server asked for a wait (Retry-After): Try again stays off, and says how long, until it is over.
  // It stays focusable (aria-disabled), so the dialog still opens on it.
  const left = action === 'retry' ? waitLeft : 0
  const waiting = left > 0
  return (
    <Dialog
      open={refusal !== null}
      onClose={onClose}
      labelledBy={`${id}-title`}
      describedBy={copy.description ? `${id}-description` : undefined}
      initialFocusRef={primaryRef}
      returnFocusRef={returnFocusRef}
    >
      <PromptPanel
        surface="dialog"
        status={copy.status}
        statusLabel={copy.statusLabel}
        section="Model Lab"
        title={copy.title}
        titleId={`${id}-title`}
        description={copy.description}
        descriptionId={`${id}-description`}
        actions={
          href ? (
            <Link ref={primaryRef as React.RefObject<HTMLAnchorElement>} href={href} className={buttonClass()}>{copy.primary}</Link>
          ) : (
            <button
              ref={primaryRef as React.RefObject<HTMLButtonElement>}
              type="button"
              aria-disabled={waiting ? true : undefined}
              data-wait={waiting ? left : undefined}
              onClick={() => {
                if (!waiting) onAction(action)
              }}
              className={cn(buttonClass(), 'aria-disabled:cursor-not-allowed aria-disabled:opacity-60')}
            >
              {copy.primary}
              {waiting ? <span aria-hidden="true" className="font-mono tabular-nums">&nbsp;· {clockText(left)}</span> : null}
            </button>
          )
        }
      />
    </Dialog>
  )
}
