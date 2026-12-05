'use client'

import Link from 'next/link'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Card from '@/components/ui/Card'
import Dialog from '@/components/ui/Dialog'
import PromptPanel from '@/components/ui/PromptPanel'
import { buttonClass } from '@/components/ui/Button'
import SentenceBuilder, { type SentenceOptionTag } from '@/components/model-lab/SentenceBuilder'
import StepRail from '@/components/model-lab/frame/StepRail'
import AvailTag from '@/components/model-lab/frame/AvailTag'
import { AllowanceBar, DuplicatesPanel, FindingList, FindingMark, FindingStatus, PriceBars, QuoteSkeleton, WhatRuns } from '@/components/model-lab/composer/TestQuote'
import RunPreview from '@/components/model-lab/composer/RunPreview'
import ModelSettings from '@/components/model-lab/composer/ModelSettings'
import ChecksSection, { type LevelQuotes } from '@/components/model-lab/composer/ChecksSection'
import {
  ChosenUniverse,
  FamiliesPicker,
  InlineFindings,
  JobStep,
  RuleUniverse,
  RunSizeMeter,
  SettingsList,
  UniversePicker,
  universeOf,
  type SettingsContext,
  type UniverseState,
} from '@/components/model-lab/composer/Steps'
import { hyperBlock, initialHyper, type HyperState, type SettingsCatalogue } from '@/lib/model-lab/settings'
import { HOLDOUT_OFFERED, RIGORS, parseCheckPolicy } from '@/lib/model-lab/check-policy'
import { Tag } from '@/components/model-lab/ui'
import { waitText } from '@/components/model-lab/Problem'
import { cn } from '@/lib/utils'
import { ModelLabError, type Draft, type ParamValue, type Plan, type Quota, type Quote, type Rigor, type Run } from '@/lib/model-lab/contract'
import { labFetch, newIdempotencyKey } from '@/lib/model-lab/client'
import { amountText, keepsIdempotencyKey, listedFindings, refusalAction, refusalStateId, variantsText, type RefusalAction } from '@/lib/model-lab/composer-view'
import { readStageCounts } from '@/lib/model-lab/results'
import { stageCountsText } from '@/lib/model-lab/set-honesty'
import { formatDay } from '@/lib/format-date'
import { stateCopy } from '@/lib/state-copy'
import { countCombinations } from '@/lib/model-lab/params'
import { capabilityTag, type Capabilities, type CapabilityJob } from '@/lib/model-lab/capabilities'
import {
  COMPOSER_STEPS,
  STEP_LABEL,
  STEP_TITLE,
  constraintChoices,
  doesOfJob,
  editorSettings,
  initialFamilies,
  initialValues,
  inlineFindings,
  isChosenKind,
  jobOfDoes,
  kindOfAssets,
  optionAvailability,
  parseStep,
  railValues,
  requestGate,
  runSize,
  sectionOf,
  stepIndex,
  stepOfCompared,
  stepSearch,
  universePhrase,
  type ComposerStep,
  type SentenceField,
} from '@/lib/model-lab/composer-steps'
import type { UniverseKind, UniverseRule } from '@/lib/model-lab/read-models'
import type { UniverseResolution } from '@/lib/model-lab/universes'
import { describeThesis, type ThesisSentence } from '@/lib/model-lab/thesis-sentence'
import { labHref, RUN } from '@/lib/model-lab/ia'

/**
 * What the old "Extra checks" toggles sent, now fixed (ia-and-checks.md §3.4): the
 * look-ahead check is a guard, always on; robustness is stress, set by the level;
 * fading is a trigger; scouting is a run kind. The draft keeps its shape.
 */
const DIAGNOSTICS = { scout: false, decay: true, robust: true, lookahead: true } as const
const QUOTE_DELAY_MS = 400
/** Quotes kept for this page, by draft: switching the level shows a price already in hand. */
const QUOTE_CACHE_MAX = 60
/** The run block's heading and its one primary action, in the Lab's noun (`lib/model-lab/ia.ts`). */
const SUMMARY = `Your ${RUN.one}`
const START = `Start ${RUN.one}`
/** The sentence slots a served setting stands behind (setting ids as served). */
const SLOT_SETTING = { who: 'who', does: 'label', benchmark: 'bench', condition: 'regime' } as const

export type ComposerInitial = Readonly<{
  sentence: ThesisSentence
  assets: readonly string[]
  thesisId: string | null
  /** The earlier run whose trained model is reused; model settings are then fixed. */
  reuse: Readonly<{ testId: string }> | null
  mode: 'new' | 'again' | 'edit'
  /** BE-41 "Test again": the run's whole draft as the platform served it, through `parseDraft`. Every setting starts from it. */
  settings?: Draft | null
  /** The run those settings come from. */
  againOf?: string | null
}>

type ComposerProps = {
  initial: ComposerInitial
  /** The capabilities payload, read on the server: every step, option and tag is drawn from it. */
  capabilities: Capabilities
  /** Quotes and runs are Pro routes: on Free the composer shows what a run is and where it opens. */
  plan: Plan
  quota: Quota
  /** B4.8: the platform's model settings catalogue; null (not served or unreadable) leaves the section and the draft's `hyper` out. */
  settings?: SettingsCatalogue | null
}

type QuoteState = 'idle' | 'loading' | 'ready' | 'failed'

/**
 * "New thesis" as the round-1 stepper (FO-3; boards Composer0..7): a step rail (Job →
 * Stocks → Target → Features → Model → Rules → Review), the live thesis sentence on top,
 * one step body at a time, addressed by `?step=` so Back and reload land on it. Every step
 * is drawn from the capabilities payload. The sentence is a reading of the settings, and
 * each of its blanks still edits them. "Your run" (the price, the allowance, the findings
 * and Start run) stays beside the steps. The draft sent is today's, unchanged: no key is
 * added (`validate.ts` `parseDraft` rebuilds it key by key).
 */
export default function Composer({ initial, capabilities, plan, quota, settings = null }: ComposerProps) {
  const router = useRouter()
  const search = useSearchParams()
  const step = parseStep(search.get('step'))
  const viewer = useMemo(() => ({ plan }), [plan])
  // The worker runs a list of tickers (`picks`); every universe kind resolves to one.
  const [sentence, setSentence] = useState<ThesisSentence>(() => ({ ...initial.sentence, universe: 'picks' }))
  const [assets, setAssets] = useState<string[]>([...initial.assets])
  const [kind, setKind] = useState<UniverseKind>(() => (initial.assets.length > 0 ? kindOfAssets(initial.assets) : 'list'))
  const [ruleRef, setRuleRef] = useState('')
  const [universeState, setUniverseState] = useState<UniverseState>({ phase: 'idle' })
  const again = initial.settings ?? null
  const [rigor, setRigor] = useState<Rigor>(again?.rigor ?? 'standard')
  const [values, setValues] = useState<Record<string, ParamValue[]>>(() => (again ? copyValues(again.values) : initialValues(capabilities)))
  const [several, setSeveral] = useState<ReadonlySet<string>>(() => new Set(again ? Object.keys(again.values).filter((id) => (again.values[id]?.length ?? 0) > 1) : []))
  const [families, setFamilies] = useState<string[]>(() => (again ? [...again.families] : initialFamilies(capabilities)))
  const [holdout, setHoldout] = useState<number | null>(again?.holdout?.months ?? null)
  const diagnostics = again?.diagnostics ?? DIAGNOSTICS
  // B4.8: only while the platform takes settings (`enabled`); off, the section is left out and nothing is sent.
  const offered = settings !== null && settings.enabled && initial.reuse === null
  const [hyper, setHyper] = useState<HyperState | null>(() => (offered ? (again?.hyper ? { preset: again.hyper.preset, values: again.hyper.values } : initialHyper(settings)) : null))

  const [quote, setQuote] = useState<Quote | null>(null)
  const [quoteState, setQuoteState] = useState<QuoteState>('idle')
  const [quoteAttempt, setQuoteAttempt] = useState(0)
  /** The three levels' quotes for one draft (`key`: the draft without its level, and the attempt). */
  const [levels, setLevels] = useState<{ key: string; quotes: LevelQuotes } | null>(null)
  const cacheRef = useRef(new Map<string, Promise<Quote>>())
  const [sending, setSending] = useState(false)
  const [refusal, setRefusal] = useState<ModelLabError | null>(null)
  /** The server's requested wait (Retry-After) after a refused run: when it ends (ms since the epoch) and how long it was. */
  const [wait, setWait] = useState<Wait | null>(null)
  const waitLeft = useSecondsLeft(wait)
  const keyRef = useRef<{ draft: string; key: string } | null>(null)
  const runRef = useRef<HTMLButtonElement>(null)
  const stockInputRef = useRef<HTMLInputElement>(null)
  const statusRef = useRef<HTMLParagraphElement>(null)
  const summaryHeadingRef = useRef<HTMLHeadingElement>(null)
  const resolveGate = useRef(requestGate())
  const [runOpen, setRunOpen] = useState(false)
  const runDetailsId = useId()
  const [checksOpen, setChecksOpen] = useState(false)
  const checksId = useId()
  const [priceOpen, setPriceOpen] = useState(false)
  const priceId = useId()
  const stepHeadingRef = useRef<HTMLHeadingElement>(null)
  /** Where focus goes when the refusal dialog closes: Run, or what Run waits for while it is off. */
  const returnRef = useRef<HTMLElement | null>(null)
  /** Focus to move once a step has drawn: its heading, or a control in it. */
  const focusNext = useRef<(() => void) | null>(null)
  const statusId = useId()
  const dialogId = useId()
  const bodyId = useId()

  const reuse = initial.reuse
  const free = plan === 'free'
  const noStocks = assets.length === 0
  const quoteNeeded = !free && !noStocks

  const draft: Draft = useMemo(
    () => ({
      sentence,
      assets,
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
      // The installed worker requires the key; the backend refuses `true` (K increment 0), so it is never asked.
      registerCandidate: false,
      ...((HOLDOUT_OFFERED || again?.holdout) && holdout !== null ? { holdout: { months: holdout } } : {}),
      ...(offered ? withHyper(hyperBlock(settings, hyper, values.model ?? [])) : {}),
    }),
    [sentence, assets, rigor, values, families, diagnostics, again, reuse, initial.mode, initial.thesisId, holdout, offered, settings, hyper]
  )
  const draftJson = JSON.stringify(draft)
  const levelsKey = `${quoteAttempt}:${JSON.stringify({ ...draft, rigor: null })}`

  useEffect(() => {
    if (!quoteNeeded) return
    let live = true
    const cache = cacheRef.current
    // One quote per draft and attempt, shared by the price and the level columns; a failure is not kept.
    const priced = (body: Draft): Promise<Quote> => {
      const key = `${quoteAttempt}:${JSON.stringify(body)}`
      const hit = cache.get(key)
      if (hit) return hit
      if (cache.size >= QUOTE_CACHE_MAX) cache.clear()
      const request = labFetch<Quote>('quotes', { method: 'POST', body })
      cache.set(key, request)
      request.catch(() => cache.delete(key))
      return request
    }
    const timer = setTimeout(() => {
      const current = JSON.parse(draftJson) as Draft
      setQuoteState('loading')
      priced(current).then(
        (next) => {
          if (!live) return
          setQuote(next)
          setQuoteState('ready')
        },
        () => {
          if (live) setQuoteState('failed')
        }
      )
      // Each level for the same draft, for the Checks section's price rows.
      void Promise.allSettled(RIGORS.map((level) => priced({ ...current, rigor: level }))).then((results) => {
        if (!live) return
        const quotes = Object.fromEntries(RIGORS.map((level, i) => {
          const result = results[i]
          return [level, result.status === 'fulfilled' ? result.value : 'failed']
        })) as Record<Rigor, Quote | 'failed'>
        setLevels({ key: levelsKey, quotes })
      })
    }, QUOTE_DELAY_MS)
    return () => {
      live = false
      clearTimeout(timer)
    }
  }, [draftJson, levelsKey, quoteNeeded, quoteAttempt])

  // A step change (a click, Back, Forward) lands on the new step's heading, or the control asked for.
  const firstStep = useRef(true)
  useEffect(() => {
    if (firstStep.current) {
      firstStep.current = false
      return
    }
    const next = focusNext.current
    focusNext.current = null
    requestAnimationFrame(() => (next ? next() : stepHeadingRef.current?.focus()))
  }, [step])

  function go(next: ComposerStep, then?: () => void) {
    if (next === step) {
      if (then) requestAnimationFrame(then)
      return
    }
    focusNext.current = then ?? null
    window.history.pushState(null, '', stepSearch(search.toString(), next))
  }

  /* ---------- what the payload says about the current choices ---------- */

  const settingById = useMemo(() => new Map(capabilities.sections.flatMap((s) => s.settings.map((x) => [x.id, x] as const))), [capabilities])
  const variants = countCombinations(draft.values)
  const choices = useMemo(() => constraintChoices(draft.values, rigor, variants), [draft.values, rigor, variants])
  const findings = useMemo(() => inlineFindings(capabilities.constraints, choices), [capabilities.constraints, choices])
  const job = jobOfDoes(capabilities.jobs, sentence.does)
  const universe = universeOf(capabilities, kind)
  const size = runSize(assets.length, draft.values.history ?? [], capabilities.limits.symbolYears)
  const rail = railValues({ job, kind, assets, sentence, families, models: (draft.values.model ?? []).map((m) => labelOf(settingById.get('model')?.options, String(m))), values: draft.values, rigor })

  const optionTag: SentenceOptionTag = (slot, key) => {
    const setting = settingById.get(SLOT_SETTING[slot])
    if (!setting?.options) return null
    if (!setting.options.some((o) => String(o.id) === key)) return 'hidden'
    return capabilityTag(optionAvailability(setting, key), viewer)
  }

  /* ---------- setters ---------- */

  function setParam(id: string, next: ParamValue[]) {
    setValues((current) => ({ ...current, [id]: next }))
  }

  function setSentenceField(field: SentenceField, next: readonly ParamValue[]) {
    setSentence((current) => {
      if (field === 'horizons' || field === 'gains' || field === 'losses') return { ...current, [field]: next.map(Number) }
      return next.length > 0 ? ({ ...current, [field]: String(next[0]) } as ThesisSentence) : current
    })
  }

  function setSeveralFor(id: string, on: boolean) {
    setSeveral((current) => {
      const next = new Set(current)
      if (on) next.add(id)
      else next.delete(id)
      return next
    })
  }

  function pickJob(next: CapabilityJob) {
    const does = doesOfJob(next)
    if (does) setSentence((current) => ({ ...current, does }))
  }

  async function resolve(nextKind: UniverseKind, reference: string) {
    const rule: UniverseRule = { kind: nextKind, ref: nextKind === 'sector' || nextKind === 'country' ? reference.trim() : null, cap: null }
    // Only the latest request's answer lands: a late list never fills a kind picked since.
    const ticket = resolveGate.current.open()
    setUniverseState({ phase: 'loading' })
    setAssets([])
    try {
      const resolution = await labFetch<UniverseResolution>('universes/resolve', { method: 'POST', body: { rule } })
      if (!resolveGate.current.current(ticket)) return
      setUniverseState({ phase: 'answered', resolution })
      if (resolution.outcome === 'resolved') setAssets([...resolution.tickers])
    } catch {
      if (!resolveGate.current.current(ticket)) return
      setUniverseState({ phase: 'failed' })
    }
  }

  function pickKind(next: UniverseKind) {
    if (next === kind) return
    resolveGate.current.cancel()
    setKind(next)
    setUniverseState({ phase: 'idle' })
    setRuleRef('')
    if (isChosenKind(next)) {
      // A list keeps what was chosen by hand; one stock keeps the first.
      setAssets((current) => (isChosenKind(kind) ? (next === 'one' ? current.slice(0, 1) : current) : []))
    } else {
      setAssets([])
      if (next !== 'sector' && next !== 'country') void resolve(next, '')
    }
  }

  function applyFix(key: string) {
    if (key === 'dropGrowth') setFamilies((current) => current.filter((f) => f !== 'Growth'))
    else if (key === 'moreHistory') setParam('history', [5])
    else if (key === 'quick') setRigor('quick')
    // The fix button goes with its finding; the reader lands on the new status.
    requestAnimationFrame(() => statusRef.current?.focus())
  }

  /** The copies' action: the first setting compared over several values, where a value that changes nothing is removed. */
  function focusCompared() {
    const find = () => document.querySelector<HTMLElement>('button[data-param-compared], [data-param-compared] button, [data-param-compared] input')
    const focus = () => {
      const target = find()
      if (!target) return
      // A compared model setting sits in a closed "Advanced" block.
      const block = target.closest('details')
      if (block && !block.open) block.open = true
      target.scrollIntoView({ block: 'center', behavior: 'smooth' })
      target.focus({ preventScroll: true })
    }
    // A compared control already drawn (a sentence blank, this step's setting) takes focus here.
    // Otherwise the stepper has not mounted it: open the step that owns it (the model catalogue's
    // own settings live on Model), then focus once that step has drawn.
    const owner = find() ? null : (stepOfCompared(capabilities, draft.values, sentence) ?? (hyper ? 'model' : null))
    if (owner) go(owner, focus)
    else requestAnimationFrame(focus)
  }

  function focusStocks() {
    if (!isChosenKind(kind)) pickKind('list')
    go('stocks', () => {
      const input = stockInputRef.current
      if (!input) return
      input.scrollIntoView({ block: 'center', behavior: 'smooth' })
      focusWhenEnabled(input)
    })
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
  const shownQuote = quoteNeeded && quoteState !== 'failed' ? quote : null
  // The criteria shown are the quote's own, and only once it prices the level on screen.
  const policy = shownQuote ? parseCheckPolicy(shownQuote.checkPolicy) : null
  const shownPolicy = policy && policy.rigor === rigor ? policy : null
  const shownLevels: LevelQuotes | null = !quoteNeeded
    ? null
    : levels && levels.key === levelsKey
      ? levels.quotes
      : { quick: null, standard: null, thorough: null }

  const ctx: SettingsContext = {
    viewer,
    sentence,
    values: draft.values,
    choices,
    findings,
    several,
    onSentence: setSentenceField,
    onValues: setParam,
    onSeveral: setSeveralFor,
  }
  // Phone only: what Details folds away (lg and up always shows it).
  const runFolded = runOpen ? undefined : 'max-lg:hidden'
  const at = stepIndex(step)
  const section = sectionOf(capabilities, step)
  const sectionTag = section && section.availability.state !== 'available' ? capabilityTag(section.availability, viewer) : null
  const steps = COMPOSER_STEPS.map((key) => ({ key, label: sectionOf(capabilities, key)?.label ?? STEP_LABEL[key], value: rail[key] }))
  const prev = at > 0 ? COMPOSER_STEPS[at - 1] : null
  const next = at < COMPOSER_STEPS.length - 1 ? COMPOSER_STEPS[at + 1] : null
  const universeText = universePhrase(kind, assets, kind === 'sector' || kind === 'country' ? ruleRef.trim() || null : null)

  return (
    <div className="space-y-6">
      <section aria-label="Your thesis" className="rounded-md border border-[var(--line)] bg-[var(--surface)] px-5 py-4 sm:px-7" data-composer-sentence="">
        {reuse ? (
          <div className="space-y-2">
            <p className="sentence font-[var(--font-display)] text-[1.35rem] leading-snug text-content-primary">{describeThesis(sentence)}.</p>
            <Tag>Trained model reused</Tag>
          </div>
        ) : (
          <SentenceBuilder sentence={sentence} onChange={setSentence} universe={{ text: universeText, onOpen: () => go('stocks') }} optionTag={optionTag} />
        )}
      </section>

      <div className="grid min-w-0 gap-6 lg:grid-cols-[15rem_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:items-start">
        {/* DOM order is the reading order at every width (rail, step, Your run), so Tab follows the eye.
            Phone: one column. Desktop: rail over Your run in the left column, the step on the right. */}
        <StepRail
          steps={steps}
          current={step}
          onSelect={(key) => go(key as ComposerStep)}
          label="New thesis steps"
          className="lg:col-start-1 lg:row-start-1"
        />
        <section aria-labelledby={`${bodyId}-title`} className="min-w-0 rounded-md border border-[var(--line)] bg-[var(--surface)] p-4 sm:p-7 lg:col-start-2 lg:row-span-2 lg:row-start-1" data-composer-step={step}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="font-mono text-caption text-content-muted">Step {at + 1} of {COMPOSER_STEPS.length}</p>
              <h2 id={`${bodyId}-title`} ref={stepHeadingRef} tabIndex={-1} className="mt-1 text-section-title text-content-primary focus:outline-none">{STEP_TITLE[step]}</h2>
            </div>
            {sectionTag ? <AvailTag tag={sectionTag.tag} reason={sectionTag.reason} /> : null}
          </div>

          <div className="mt-4 space-y-4 sm:mt-6 sm:space-y-6">
            {step === 'job' ? (
              <JobStep jobs={capabilities.jobs} chosen={job} onPick={pickJob} viewer={viewer} />
            ) : step === 'stocks' ? (
              <>
                <UniversePicker universes={capabilities.universes} kind={kind} onKind={pickKind} viewer={viewer} />
                {universe && isChosenKind(kind) ? (
                  <ChosenUniverse universe={universe} assets={assets} onChange={setAssets} inputRef={stockInputRef} onAddRequest={focusStocks} />
                ) : universe ? (
                  <RuleUniverse
                    universe={universe}
                    state={universeState}
                    reference={ruleRef}
                    onRef={setRuleRef}
                    onResolve={() => void resolve(kind, ruleRef)}
                    onUseList={() => pickKind('list')}
                    viewer={viewer}
                  />
                ) : null}
                <div className="grid gap-6 border-t border-[var(--line)] pt-4 md:grid-cols-2">
                  <SettingsList settings={editorSettings(section)} ctx={ctx} phoneOpen={0} />
                  {/* On a phone the run size reads in Your run (Details), not twice (FV-35 length). */}
                  <div className="max-md:hidden">
                    <RunSizeMeter size={size} />
                  </div>
                </div>
              </>
            ) : step === 'features' ? (
              reuse ? (
                <AsTrained />
              ) : (
                <>
                  <FamiliesPicker capabilities={capabilities} families={families} onChange={setFamilies} viewer={viewer} />
                  <InlineFindings findings={findings.filter((f) => f.setting === 'families')} viewer={viewer} />
                  <SettingsList settings={editorSettings(section)} ctx={ctx} phoneOpen={0} />
                </>
              )
            ) : step === 'model' ? (
              reuse ? (
                <AsTrained />
              ) : (
                <>
                  <SettingsList settings={editorSettings(section)} ctx={ctx} />
                  {offered && settings && hyper ? (
                    <ModelSettings catalogue={settings} state={hyper} models={draft.values.model ?? []} onChange={setHyper} />
                  ) : null}
                </>
              )
            ) : step === 'review' ? (
              <>
                <YourChoices steps={steps} onEdit={(key) => go(key)} />
                {shownQuote ? (
                  <button
                    type="button"
                    aria-expanded={priceOpen}
                    aria-controls={priceId}
                    onClick={() => setPriceOpen((open) => !open)}
                    className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 rounded-md border border-[var(--line)] px-4 text-sm text-content-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] md:hidden"
                    data-review-quote-toggle=""
                  >
                    <span className="font-medium">Price</span>
                    <span className="font-mono tabular-nums text-content-muted">{priceOpen ? 'Hide' : amountText(shownQuote.total, shownQuote.unit)}</span>
                  </button>
                ) : null}
                {shownQuote ? (
                  <div id={priceId} className={cn('grid gap-6 md:grid-cols-2', !priceOpen && 'max-md:hidden')} data-review-quote="">
                    <WhatRuns quote={shownQuote} reuse={reuse !== null} />
                    <PriceBars quote={shownQuote} />
                  </div>
                ) : null}
                {/* Phone: the checks open from one line that names the chosen stress level (FV-35 length). */}
                <button
                  type="button"
                  aria-expanded={checksOpen}
                  aria-controls={checksId}
                  onClick={() => setChecksOpen((open) => !open)}
                  className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 rounded-md border border-[var(--line)] px-4 text-sm text-content-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] md:hidden"
                  data-review-checks-toggle=""
                >
                  <span className="font-medium">Checks</span>
                  <span className="text-content-muted">{checksOpen ? 'Hide' : rail.review}</span>
                </button>
                <div id={checksId} className={checksOpen ? undefined : 'max-md:hidden'} data-review-checks="">
                <ChecksSection
                  rigor={rigor}
                  onRigor={setRigor}
                  policy={shownPolicy}
                  levels={shownLevels}
                  holdout={holdout}
                  onHoldout={setHoldout}
                  quote={shownQuote}
                />
                </div>
                <InlineFindings findings={findings.filter((f) => f.setting === 'rigor' || f.setting === 'holdout')} viewer={viewer} />
              </>
            ) : (
              <SettingsList settings={editorSettings(section)} ctx={ctx} />
            )}
          </div>

          {/* One row on a phone too: tighter button sides below sm, wrapping only if a served label is long. */}
          <nav aria-label="Step" className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--line)] pt-4 sm:mt-8 sm:gap-3 sm:pt-5">
            {prev ? (
              <button type="button" onClick={() => go(prev)} className={cn(buttonClass({ variant: 'secondary', size: 'md' }), 'max-sm:px-3')}>Back</button>
            ) : <span />}
            {next ? (
              <span className="flex flex-wrap items-center gap-2 sm:gap-3">
                {next !== 'review' ? (
                  <button type="button" onClick={() => go('review')} className={cn(buttonClass({ variant: 'ghost', size: 'md' }), 'max-sm:px-2')}>Skip to review</button>
                ) : null}
                <button type="button" onClick={() => go(next)} className={cn(buttonClass({ size: 'md' }), 'max-sm:px-3')}>Next: {sectionOf(capabilities, next)?.label ?? STEP_LABEL[next]}</button>
              </span>
            ) : null}
          </nav>
        </section>

        <aside aria-label={SUMMARY} className="min-w-0 lg:col-start-1 lg:row-start-2">
          <Card padding="md" className="space-y-4 max-lg:p-4 lg:space-y-5">
            <div className="flex items-center justify-between gap-3">
              <h2 ref={summaryHeadingRef} tabIndex={-1} className="text-card-title text-content-primary">{SUMMARY}</h2>
              {/* Phone: Your run is a summary (status, Start run); its size and allowance open here (FV-35 length). */}
              <button
                type="button"
                aria-expanded={runOpen}
                aria-controls={runDetailsId}
                onClick={() => setRunOpen((open) => !open)}
                className="min-h-11 text-sm text-content-primary underline decoration-[var(--line-strong)] underline-offset-4 focus-visible:outline-2 focus-visible:outline-[var(--accent)] lg:hidden"
                data-composer-run-toggle=""
              >
                {runOpen ? 'Hide details' : 'Details'}
              </button>
            </div>

            {free ? (
              <ProGate />
            ) : noStocks ? (
              <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-content-primary" id={statusId} data-composer-status="no-stocks">
                <FindingMark severity="block" size="sm" />
                Stocks needed
                <button type="button" onClick={focusStocks} className={cn(buttonClass({ variant: 'secondary', size: 'sm' }), 'ml-auto')}>Add a stock</button>
              </p>
            ) : quoteState === 'failed' ? (
              <QuoteFailed onRetry={() => setQuoteAttempt((n) => n + 1)} />
            ) : (
              <div className={cn('space-y-3', quoteState === 'loading' && shownQuote && 'opacity-60')} aria-busy={quoteState !== 'ready'}>
                {shownQuote ? (
                  <div className="space-y-3" aria-live="polite">
                    <FindingStatus findings={shownQuote.findings} statusRef={statusRef} id={statusId} />
                    <p className={cn('font-mono text-caption tabular-nums text-content-primary', runFolded)} data-composer-variants="">{quoteCountText(shownQuote)}</p>
                    <DuplicatesPanel quote={shownQuote} onChange={focusCompared} />
                    {/* A blocking finding stays in view with its fix; notes alone fold into Details on a phone. */}
                    <div className={shownQuote.findings.some((f) => f.severity === 'block') ? undefined : runFolded}>
                      <FindingList findings={listedFindings(shownQuote)} onFix={applyFix} />
                    </div>
                  </div>
                ) : (
                  <QuoteSkeleton />
                )}
              </div>
            )}

            <div id={runDetailsId} className={cn('border-t border-[var(--line)] pt-4', runFolded)} data-composer-run-details="">
              <RunSizeMeter size={size} />
            </div>

            {free ? null : (
              <div className="space-y-4 border-t border-[var(--line)] pt-4" data-composer-spend="">
                {/* The balance sits where it is spent, right above Run (FV-29). On a phone it opens with Details. */}
                <div className={runFolded}>
                  <AllowanceBar quota={quota} total={shownQuote ? shownQuote.total : null} />
                </div>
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

      </div>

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

function copyValues(values: Draft['values']): Record<string, ParamValue[]> {
  return Object.fromEntries(Object.entries(values).map(([id, list]) => [id, [...list]]))
}

function labelOf(options: readonly { id: string | number; label: string | null }[] | null | undefined, id: string): string {
  return options?.find((o) => String(o.id) === id)?.label ?? id
}

/** A reused trained model: its features and model stay as trained. */
function AsTrained() {
  return <p className="text-body-sm text-content-muted" data-as-trained="">As trained in the earlier {RUN.one}. Rules and trading can still change.</p>
}

/** Review: each step's choice, with the way back to it. */
function YourChoices({ steps, onEdit }: { steps: readonly { key: ComposerStep; label: string; value: string | null }[]; onEdit: (key: ComposerStep) => void }) {
  return (
    <div>
      <h3 className="text-label-sm font-medium text-content-primary">Your choices</h3>
      <ol className="mt-2 divide-y divide-[var(--line)] border-y border-[var(--line)]" aria-label="Your choices">
        {steps.filter((s) => s.key !== 'review').map((s, i) => (
          <li key={s.key} className="grid grid-cols-[1.5rem_6rem_minmax(0,1fr)_auto] items-center gap-3 py-2 text-sm">
            <span className="font-mono text-caption text-content-muted">{i + 1}</span>
            <span className="text-content-primary">{s.label}</span>
            <span className="min-w-0 truncate text-content-muted">{s.value ?? 'Not chosen'}</span>
            <button type="button" onClick={() => onEdit(s.key)} className="min-h-6 text-sm text-content-primary underline decoration-[var(--line-strong)] underline-offset-4" aria-label={`Edit ${s.label}`}>Edit</button>
          </li>
        ))}
      </ol>
    </div>
  )
}

function withHyper(block: ReturnType<typeof hyperBlock>): Pick<Draft, 'hyper'> {
  return block ? { hyper: block } : {}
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

/** "3 variants", or distinct work by stage when the quote serves it. */
function quoteCountText(quote: Quote): string {
  const distinct = readStageCounts(quote.stageCounts)
  return distinct ? stageCountsText(distinct) : variantsText(quote.variants)
}

/**
 * Focus a control now, or as soon as it turns on: the stock search is off while the ticker
 * index loads, and the Stocks step draws it fresh. Gives up after a few seconds.
 */
function focusWhenEnabled(input: HTMLInputElement) {
  if (!input.disabled) {
    input.focus({ preventScroll: true })
    return
  }
  const observer = new MutationObserver(() => {
    if (input.disabled) return
    observer.disconnect()
    input.focus({ preventScroll: true })
  })
  observer.observe(input, { attributes: true, attributeFilter: ['disabled'] })
  window.setTimeout(() => observer.disconnect(), 5000)
}
