'use client'

import Link from 'next/link'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Card from '@/components/ui/Card'
import Dialog from '@/components/ui/Dialog'
import PromptPanel from '@/components/ui/PromptPanel'
import { buttonClass } from '@/components/ui/Button'
import OfficialComparison from '@/components/model-lab/composer/OfficialComparison'
import SentenceBuilder, { benchmarkWord, orText, type SentenceOptionTag } from '@/components/model-lab/SentenceBuilder'
import StepRail from '@/components/model-lab/frame/StepRail'
import AvailTag from '@/components/model-lab/frame/AvailTag'
import Skeleton from '@/components/ui/Skeleton'
import { AllowanceBar, DuplicatesPanel, FindingList, FindingMark, FindingStatus, HoldOutLater, PriceBars, QuoteSkeleton, WhatRuns } from '@/components/model-lab/composer/TestQuote'
import { FoldLine } from '@/components/model-lab/composer/ReviewFold'
import ReviewSummary from '@/components/model-lab/ReviewSummary'
import ConfirmRun from '@/components/model-lab/ConfirmRun'
import ThesisChoice, { useThesisChoice } from '@/components/model-lab/composer/ThesisChoice'
import ReviewWarnings from '@/components/model-lab/composer/ReviewWarnings'
import RunPreview from '@/components/model-lab/composer/RunPreview'
import WaitOver from '@/components/model-lab/composer/WaitOver'
import ModelSettings from '@/components/model-lab/composer/ModelSettings'
import ChecksSection, { type LevelQuotes } from '@/components/model-lab/composer/ChecksSection'
import { pricesOnFileState, type SpansAnswer } from '@/lib/model-lab/price-spans'
import { composerServed } from '@/lib/model-lab/composer-served'
import BoardSlot, { ServedProvider } from '@/components/model-lab/composer/BoardSlot'
import { chosenSpans, type ChosenSpansPhase, type ChosenUnavailable } from '@/lib/model-lab/chosen-spans'
import { useShareResolvedDataset } from '@/components/model-lab/composer/ResolvedDataset'
import { modelCardPrice } from '@/lib/model-lab/model-card'
import { CatalogueBars, ClassesRow, ConfidenceChart, HitMeans, IdeaChips, BenchCardBody, JobDecides, ModelCardBody, PastHitRate, PricesOnFile, ReportShows, RoundTrip, RunContext, SelectedFeatures, StartFromSet, StoredWithRun, TestingChart } from '@/components/model-lab/composer/BoardParts'
import type { ConfidenceRead } from '@/lib/model-lab/confidence'
import { BENCH_SUB, LUCK_BLOCK, LUCK_ROWS, MODEL_SHORT, POSITION_SETTINGS, RULE_SETTINGS, benchmarkBlock, hitRule, holdOutNotKept, selectedFeatures } from '@/lib/model-lab/composer-board'
import { screenHues } from '@/lib/model-lab/frame'
import {
  ChosenUniverse,
  FamiliesPicker,
  PhoneFold,
  InlineFindings,
  JobStep,
  PositionsGroup,
  TestingFields,
  RuleUniverse,
  RunSizeMeter,
  SettingRow,
  SettingsList,
  UniversePicker,
  universeOf,
  type SettingsContext,
  type UniverseState,
} from '@/components/model-lab/composer/Steps'
import { hyperBlock, initialHyper, presetSpec, type HyperState, type SettingsCatalogue } from '@/lib/model-lab/settings'
import { draftSearch, initialSearch, searchBlock, type SearchDraft, type SearchState } from '@/lib/model-lab/search'
import { HOLDOUT_MONTHS, HOLDOUT_OFFERED, RIGORS, RIGOR_WORDS, parseCheckPolicy } from '@/lib/model-lab/check-policy'
import { Tag } from '@/components/model-lab/ui'
import { waitText } from '@/components/model-lab/Problem'
import { cn } from '@/lib/utils'
import { ModelLabError, type Draft, type ParamValue, type Plan, type Quota, type Quote, type Rigor, type Run } from '@/lib/model-lab/contract'
import { labFetch, newIdempotencyKey } from '@/lib/model-lab/client'
import { amountFigure, amountText, holdOutLater, listedFindings, quoteStateId, refusalAction, refusalStateId, runsOpenWithPro, SENT_BEFORE, submissionAfter, variantsText, type Refusal, type RefusalAction, type Submission } from '@/lib/model-lab/composer-view'
import { readStageCounts } from '@/lib/model-lab/results'
import { stageCountsText } from '@/lib/model-lab/set-honesty'
import { formatDay } from '@/lib/format-date'
import { stateCopy, type StateId } from '@/lib/state-copy'
import { reviewRows } from '@/lib/model-lab/review-summary'
import { countCombinations } from '@/lib/model-lab/params'
import { capabilityTag, type Capabilities, type CapabilityJob, type CapabilitySetting } from '@/lib/model-lab/capabilities'
import {
  COMPOSER_STEPS,
  STEP_LABEL,
  STEP_TITLE,
  constraintChoices,
  appliedValues,
  settingApplies,
  doesOfJob,
  editorSettings,
  familySelectable,
  UNIVERSE_WORDS,
  inlineFindings,
  isChosenKind,
  jobOfDoes,
  kindOfAssets,
  optionAvailability,
  parseStep,
  railValues,
  runSize,
  sectionOf,
  sentenceValues,
  stepIndex,
  stepOfCompared,
  startOf,
  stepSearch,
  namedUniverse,
  universeName,
  trainedFamilies,
  universePhrase,
  whoOfFamilies,
  type ComposerStep,
  type SentenceField,
} from '@/lib/model-lab/composer-steps'
import type { UniverseKind } from '@/lib/model-lab/read-models'
import { universeWindowKey, type UniverseResolution } from '@/lib/model-lab/universes'
import { ruleListFollower, runAllowed } from '@/lib/model-lab/universe-follow'
import { describeThesis, type ThesisSentence } from '@/lib/model-lab/thesis-sentence'
import type { ThesisContext } from '@/lib/model-lab/theses'
import { ARRIVAL_PATH } from '@/lib/model-lab/draft-link'
import { labHref, RUN } from '@/lib/model-lab/ia'

const QUOTE_DELAY_MS = 400
type ResolvedList = Extract<UniverseResolution, { outcome: 'resolved' }>
/** Quotes kept for this page, by draft: switching the level shows a price already in hand. */
const QUOTE_CACHE_MAX = 60
/** The run block's heading and its one primary action, in the Lab's noun (`lib/model-lab/ia.ts`). */
/** Composer board side card: "This run", its total, and "Run test" (Composer1..7). */
const SUMMARY = `This ${RUN.one}`
const START = 'Run test'
/** The sentence slots a served setting stands behind (setting ids as served). */
const SLOT_SETTING = { who: 'who', does: 'label', benchmark: 'bench', condition: 'regime' } as const

/**
 * Where the draft came from. It decides the words and the acts around the draft, never a value in it:
 * - `blank`: a new thesis, from an idea, a job or nothing;
 * - `thesis`: another run of a thesis that exists, or its edit. `testId` is the run whose whole draft `start` is, as the
 *   platform served it (`composer-start.ts`); null when `start` holds the default settings;
 * - `link`: a test prepared outside this page.
 */
export type ComposerOrigin =
  | Readonly<{ kind: 'blank' }>
  | Readonly<{ kind: 'thesis'; testId: string | null; thesisTitle: string | null }>
  | Readonly<{ kind: 'link' }>

export type ComposerInitial = Readonly<{
  /** The draft on screen before any change: every control starts from it (`composer-steps.ts` `startDraft`). */
  start: Draft
  /** The name of the list its stocks came from, for the sentence, while they are the same. */
  listName?: string | null
  origin: ComposerOrigin
  /** ENG-367: the existing thesis's served `context` (what was tried, where the run lands); null for a new thesis. */
  context: ThesisContext | null
}>

type ComposerProps = {
  initial: ComposerInitial
  /** The capabilities payload, read on the server: every step, option and tag is drawn from it. */
  capabilities: Capabilities
  /** Which locked settings read as open. Who may run a test is the quota's to say (`runsOpenWithPro`). */
  plan: Plan
  quota: Quota
  /** B4.8: the platform's model settings catalogue; null (not served or unreadable) leaves the section and the draft's `hyper` out. */
  settings?: SettingsCatalogue | null
  /** Prepared tests are open to the reader (`openFeatures`): Review lists all a test uses. */
  draftLink?: boolean
  /** The draft each time a choice changes it, without its thesis; null when it is back at `initial.start`. With it, the name of the list its stocks came from. */
  onDraft?: (draft: Draft | null, listName: string | null) => void
  /** A run was started from this draft. */
  onRun?: () => void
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
export default function Composer({ initial, capabilities, plan, quota, settings = null, draftLink = false, onDraft, onRun }: ComposerProps) {
  const router = useRouter()
  const search = useSearchParams()
  const { start, origin } = initial
  // A test prepared outside this page opens on Review, is given its thesis there and is confirmed before it runs.
  const prepared = origin.kind === 'link'
  /** The run whose settings these are, for the words that say so. */
  const againOf = origin.kind === 'thesis' ? origin.testId : null
  const step = parseStep(search.get('step'), prepared ? 'review' : undefined)
  const viewer = useMemo(() => ({ plan }), [plan])
  // The worker runs a list of tickers (`picks`); every universe kind resolves to one.
  const [picked, setSentence] = useState<ThesisSentence>(() => ({ ...start.sentence, universe: 'picks' }))
  const [assets, setAssets] = useState<string[]>([...start.assets])
  const [kind, setKind] = useState<UniverseKind>(() => (start.assets.length > 0 ? kindOfAssets(start.assets) : 'list'))
  const [ruleRef, setRuleRef] = useState('')
  const [universeState, setUniverseState] = useState<UniverseState>({ phase: 'idle' })
  // A rule list being asked again for a moved period: the one on screen is for the period before.
  const [listUpdating, setListUpdating] = useState(false)
  // A draft someone already chose whole (an earlier run's, a prepared test's), not a starting point:
  // its compared values open as such, and its model settings go back as served until changed here.
  const whole = prepared || againOf !== null
  const [rigor, setRigor] = useState<Rigor>(start.rigor)
  const [values, setValues] = useState<Record<string, ParamValue[]>>(() => copyValues(start.values))
  const [several, setSeveral] = useState<ReadonlySet<string>>(() => new Set(whole ? Object.keys(start.values).filter((id) => start.values[id].length > 1) : []))
  // A prepared test always names a family: with none, the reader took the last one off and has yet to choose.
  const [families, setFamilies] = useState<string[]>(() => (prepared && start.families.length === 0 ? [] : trainedFamilies(start.sentence.who, start.families)))
  // The platform trains on the family of `who` whatever the draft's families say: a family removed here leaves both.
  const sentence = useMemo<ThesisSentence>(() => ({ ...picked, who: whoOfFamilies(start.sentence.who, families) }), [picked, start.sentence.who, families])
  const [holdout, setHoldout] = useState<number | null>(start.holdout?.months ?? null)
  /** ENG-833: the benchmark ticker's symbol; kept while another benchmark is chosen, sent only with `ticker`. */
  const [benchmarkSymbol, setBenchmarkSymbol] = useState<string | null>(start.benchmarkSymbol ?? null)
  // B4.8: only when the settings catalogue was read; without it the section is left out and nothing is sent.
  const offered = settings !== null && start.reuseTestId === null
  const [hyper, setHyper] = useState<HyperState | null>(() => (offered ? startHyper(settings, start, whole) : null))
  // BE-41 "Test again" reuses every setting: the run's own `hyper` (or none) goes back as served,
  // under the run's own catalogue version, until the reader changes a model setting here.
  const [hyperChanged, setHyperChanged] = useState(false)
  // The draft's own settings go back as served even when the catalogue could not be read here.
  const hyperAsServed = whole && !hyperChanged
  // ENG-836: "Search settings for me", off until the reader turns it on; a Test again of a searched run starts on.
  const [searchState, setSearchState] = useState<SearchState>(() => initialSearch(capabilities.search ?? null, draftSearch(start)))
  // The search goes in the draft only when the switch can be used: settings offered, the search served
  // enabled and its setting selectable for this viewer (the same test ModelSettings draws the switch on).
  // A searched run that cannot search now is held (not offered), rather than run without it.
  const searchSetting = capabilities.sections.flatMap((s) => s.settings).find((x) => x.id === 'search') ?? null
  const searchOpen = offered && !!capabilities.search?.enabled && !!searchSetting && capabilityTag(searchSetting.availability, viewer).selectable
  const held = draftSearch(start) !== null && !searchOpen

  const [quote, setQuote] = useState<Quote | null>(null)
  const [quoteState, setQuoteState] = useState<QuoteState>('idle')
  /** The draft the quote and its state on screen are for (ENG-903): any other draft waits for its own. */
  const [quotedDraft, setQuotedDraft] = useState<string | null>(null)
  const [quoteAttempt, setQuoteAttempt] = useState(0)
  /** Why the last price did not come, and the wait the server asked for before the next one. */
  const [quoteFailure, setQuoteFailure] = useState<ModelLabError | null>(null)
  const [quoteWait, setQuoteWait] = useState<Wait | null>(null)
  const quoteLeft = useSecondsLeft(quoteWait)
  const quoteHeld = quoteLeft > 0
  /** The draft and attempt the server asked to wait for: asked again only by Try again. */
  const heldKey = useRef<string | null>(null)
  /** The three levels' quotes for one draft (`key`: the draft without its level, and the attempt). */
  const [levels, setLevels] = useState<{ key: string; quotes: LevelQuotes } | null>(null)
  const cacheRef = useRef(new Map<string, Promise<Quote>>())
  const [sending, setSending] = useState(false)
  /** One run at a time, from the press itself: `sending` draws only on the next render. */
  const inFlight = useRef(false)
  /** The draft whose run is being confirmed; another draft asks again. */
  const [confirming, setConfirming] = useState<string | null>(null)
  // The question belongs to Review: the browser's Back leaves it answered with nothing.
  if (confirming !== null && step !== 'review') setConfirming(null)
  const [refusal, setRefusal] = useState<RefusedRun | null>(null)
  /** The server's requested wait (Retry-After) after a refused run: when it ends (ms since the epoch) and how long it was. */
  const [wait, setWait] = useState<Wait | null>(null)
  const waitLeft = useSecondsLeft(wait)
  const submissionRef = useRef<Submission | null>(null)
  const runRef = useRef<HTMLButtonElement>(null)
  const stockInputRef = useRef<HTMLInputElement>(null)
  const statusRef = useRef<HTMLParagraphElement>(null)
  /** A fix was applied: focus the status when the new draft's quote is on screen. */
  const focusStatusOnQuote = useRef(false)
  const [fixTick, setFixTick] = useState(0)
  const summaryHeadingRef = useRef<HTMLHeadingElement>(null)
  const [runOpen, setRunOpen] = useState(false)
  const runDetailsId = useId()
  const [checksOpen, setChecksOpen] = useState(false)
  const [costsOpen, setCostsOpen] = useState(false)
  const checksId = useId()
  const costsId = useId()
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

  const reuse = start.reuseTestId
  const needsPro = runsOpenWithPro(quota)
  const landing = useThesisChoice(prepared && !needsPro)
  const thesisId = prepared ? landing.thesisId : start.thesisId
  const noStocks = assets.length === 0
  // finance-backend #207: the latest resolution's research dataset and price spans: the rule's list,
  // or the stocks picked by hand (ENG-827, asked for their spans alone).
  const [chosenAnswer, setChosenList] = useState<ResolvedList | ChosenUnavailable | null>(null)
  const chosenList = chosenAnswer?.outcome === 'resolved' ? chosenAnswer : null
  const ruleList = universeState.phase === 'answered' && universeState.resolution.outcome === 'resolved' ? universeState.resolution : null
  const resolved = ruleList ?? (isChosenKind(kind) ? chosenList : null)
  useShareResolvedDataset(resolved?.dataset ?? null)
  // "A ticker" with no symbol yet: the platform refuses the draft, so nothing is priced until one is picked.
  const symbolNeeded = sentence.benchmark === 'ticker' && benchmarkSymbol === null
  // With no family chosen there is no draft to send: the platform would train on the family of `who`.
  const familyNeeded = reuse === null && families.length === 0
  const quoteNeeded = !needsPro && !noStocks && !held && !symbolNeeded && !familyNeeded

  const draft: SearchDraft = useMemo(
    () => ({
      sentence,
      assets,
      rigor,
      // A served setting off for these choices is left out (`appliedValues`): the platform refuses it.
      values: appliedValues(
        { ...values, ...sentenceValues(sentence) },
        capabilities,
        rigor
      ),
      families,
      diagnostics: start.diagnostics,
      reuseTestId: reuse,
      thesisId,
      // The installed worker requires the key; the backend refuses `true` (K increment 0), so it is never asked.
      registerCandidate: false,
      ...((HOLDOUT_OFFERED || start.holdout) && holdout !== null ? { holdout: { months: holdout } } : {}),
      ...(sentence.benchmark === 'ticker' && benchmarkSymbol !== null ? { benchmarkSymbol } : {}),
      ...(hyperAsServed ? withHyper(servedHyper(start, values.model ?? [])) : offered ? withHyper(hyperBlock(settings, hyper, values.model ?? [])) : {}),
      ...withSearch(searchOpen ? searchBlock(capabilities.search ?? null, searchState, hyper, settings, values.model ?? []) : null),
    }),
    [sentence, assets, rigor, values, capabilities, families, start, reuse, thesisId, holdout, benchmarkSymbol, offered, settings, hyper, hyperAsServed, searchState, searchOpen]
  )
  const draftJson = JSON.stringify(draft)
  // The thesis is where the test lands, not part of it.
  const testJson = JSON.stringify({ ...draft, thesisId: null })
  const listName = isChosenKind(kind)
    ? initial.listName && assets.join() === start.assets.join() ? initial.listName : null
    : universeName(kind, kind === 'sector' || kind === 'country' ? ruleRef.trim() || null : null)
  const drawn = useRef({ first: testJson, last: testJson })
  useEffect(() => {
    if (!onDraft || drawn.current.last === testJson) return
    drawn.current.last = testJson
    onDraft(testJson === drawn.current.first ? null : (JSON.parse(testJson) as Draft), listName)
  }, [testJson, listName, onDraft])
  const windowKey = universeWindowKey(draft)
  const levelsKey = `${quoteAttempt}:${JSON.stringify({ ...draft, rigor: null })}`

  useEffect(() => {
    if (!quoteNeeded || quoteHeld || heldKey.current === `${quoteAttempt}:${draftJson}`) return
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
          setQuotedDraft(draftJson)
          setQuoteState('ready')
        },
        (error: unknown) => {
          if (!live) return
          const failure = error instanceof ModelLabError ? error : new ModelLabError('upstream')
          setQuoteFailure(failure)
          if (draftLink && failure.code === 'rate-limited' && failure.retryAfter !== null && failure.retryAfter > 0) {
            heldKey.current = `${quoteAttempt}:${draftJson}`
            setQuoteWait({ at: Date.now() + failure.retryAfter * 1000, seconds: failure.retryAfter })
          }
          // The quote on screen priced another draft: it must not come back while this one is asked again (ENG-903).
          setQuote(null)
          setQuotedDraft(draftJson)
          setQuoteState('failed')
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
  }, [draftJson, levelsKey, quoteNeeded, quoteAttempt, quoteHeld, draftLink])

  // A step change (a click, Back, Forward) lands on the new step's heading, or the control asked for.
  const stepDrawn = useRef(step)
  useEffect(() => {
    if (stepDrawn.current === step) return
    stepDrawn.current = step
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
  // ENG-365: Composer6 "Rules on confidence" draws the reader's own last run of this job, read once
  // per job when the Rules step opens (BFF `confidence?job=`), never on the other steps.
  const [confidence, setConfidence] = useState<Readonly<Record<string, ConfidenceRead>>>({})
  const confidenceJob = step === 'rules' && job ? job.id : null
  const confidenceRead = confidenceJob ? confidence[confidenceJob] : undefined
  useEffect(() => {
    if (!confidenceJob || confidenceRead) return
    const controller = new AbortController()
    labFetch<ConfidenceRead>(`confidence?job=${encodeURIComponent(confidenceJob)}`, { signal: controller.signal })
      .then((read) => setConfidence((known) => ({ ...known, [confidenceJob]: read })))
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') return
        setConfidence((known) => ({ ...known, [confidenceJob]: { state: 'failed' } }))
      })
    return () => controller.abort()
  }, [confidenceJob, confidenceRead])
  const retryConfidence = () => {
    if (!confidenceJob) return
    setConfidence((known) => Object.fromEntries(Object.entries(known).filter(([key]) => key !== confidenceJob)))
  }
  const universe = universeOf(capabilities, kind)
  const size = runSize(assets.length, draft.values.history ?? [], capabilities.limits.symbolYears)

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

  // The rule list follows the test's period (finance-backend ENG-707): asked with the draft, and
  // again when history, hold-out, learning or test window, or benchmark move.
  const [follower] = useState(() =>
    ruleListFollower({
      post: (body) => labFetch<UniverseResolution>('universes/resolve', { method: 'POST', body }),
      show: setUniverseState,
      setAssets,
      updating: setListUpdating,
      delayMs: QUOTE_DELAY_MS,
    })
  )
  useEffect(() => follower.drafted(draft), [follower, draft])
  const resolvedWindow = useRef(windowKey)
  useEffect(() => {
    if (resolvedWindow.current === windowKey) return
    resolvedWindow.current = windowKey
    follower.periodMoved()
  }, [windowKey, follower])
  useEffect(() => () => follower.leave(), [follower])
  const [spansPhase, setSpansPhase] = useState<ChosenSpansPhase>('idle')
  const [spans] = useState(() =>
    chosenSpans({
      post: (body) => labFetch<UniverseResolution>('universes/resolve', { method: 'POST', body }),
      show: setChosenList,
      phase: setSpansPhase,
      delayMs: QUOTE_DELAY_MS,
    })
  )
  useEffect(() => spans.chosen(kind, assets), [spans, kind, assets])
  useEffect(() => () => spans.leave(), [spans])

  function pickKind(next: UniverseKind) {
    if (next === kind) return
    follower.leave()
    setKind(next)
    setUniverseState({ phase: 'idle' })
    setRuleRef('')
    if (isChosenKind(next)) {
      // A list keeps what was chosen by hand; one stock keeps the first.
      setAssets((current) => (isChosenKind(kind) ? (next === 'one' ? current.slice(0, 1) : current) : []))
    } else {
      setAssets([])
      if (next !== 'sector' && next !== 'country') void follower.resolve(next, '')
    }
  }

  function applyFix(key: string) {
    if (key === 'dropGrowth') setFamilies((current) => current.filter((f) => f !== 'Growth'))
    else if (key === 'moreHistory') setParam('history', [5])
    else if (key === 'quick') setRigor('quick')
    // The fix button goes with its finding; the reader lands on the new status once the fixed draft's quote is drawn (ENG-903).
    focusStatusOnQuote.current = true
    setFixTick((n) => n + 1)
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
    if (draftLink && costsCompared) setCostsOpen(true)
    const owner = find() ? null : (stepOfCompared(capabilities, draft.values, sentence) ?? (hyper ? 'model' : null))
    if (owner) go(owner, focus)
    else requestAnimationFrame(focus)
  }

  /** "Pick a ticker": the Target step, with the benchmark ticker's search in view and focused (ENG-833). */
  function focusSymbol() {
    go('target', () => {
      const input = document.querySelector<HTMLInputElement>('[data-symbol-setting] input[type="search"]')
      if (!input) return
      input.scrollIntoView({ block: 'center', behavior: 'smooth' })
      focusWhenEnabled(input)
    })
  }

  /** "Choose", "Choose a thesis": Review, with the thesis choice in view and focused. */
  function focusThesis() {
    go('review', () => {
      const choice = document.querySelector<HTMLElement>('[data-thesis-choice]')
      const control = choice?.querySelector('select') ?? choice?.querySelector('input')
      choice?.scrollIntoView({ block: 'center', behavior: 'smooth' })
      control?.focus({ preventScroll: true })
    })
  }

  /** "Add a family": the Features step, on the first family that can be picked. */
  function focusFamilies() {
    go('features', () => document.querySelector<HTMLButtonElement>('[data-families] button[data-family]')?.focus())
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
    if (!quote || !canSubmit || inFlight.current) return
    // Run waits out the server's Retry-After as the dialog's Try again does.
    if (wait !== null && Date.now() < wait.at) return
    const submission = submissionRef.current?.draft === draftJson ? submissionRef.current : { draft: draftJson, key: newIdempotencyKey(), lost: false }
    submissionRef.current = submission
    inFlight.current = true
    setSending(true)
    setRefusal(null)
    try {
      const run = await labFetch<Run>('runs', { method: 'POST', body: draft, idempotencyKey: submission.key })
      onRun?.()
      router.push(labHref.run(run.id))
    } catch (error) {
      let failure: RefusedRun = error instanceof ModelLabError ? error : new ModelLabError('upstream')
      submissionRef.current = submissionAfter(submission, failure.code)
      // The allowance or the plan changed under the reader: read them again and price
      // the run again, so neither the meter nor the checks offer what was just refused.
      if (failure.code === 'quota' || failure.code === 'forbidden') {
        router.refresh()
        // Run is off from now until the new price is in, not only once the request starts.
        setQuoteState('loading')
        setQuoteAttempt((n) => n + 1)
      }
      // Of what a prepared test names only its thesis can be missing, and the list says whether it is.
      // After a lost answer it can also be the run itself: the reader looks in the runs, and Run then starts another.
      if ((prepared || submission.lost) && failure.code === 'not-found' && !(thesisId && (await landing.missing(thesisId)))) {
        failure = submission.lost ? { code: 'not-found', reason: SENT_BEFORE, retryAfter: null } : new ModelLabError('unavailable')
        if (submission.lost) submissionRef.current = null
      }
      const seconds = refusalAction(failure, prepared) === 'retry' ? failure.retryAfter : null
      setWait(seconds !== null && seconds > 0 ? { at: Date.now() + seconds * 1000, seconds } : null)
      setRefusal(failure)
      setSending(false)
      inFlight.current = false
    }
  }

  /** Run: sent at once, or asked first for a prepared test. */
  function pressRun() {
    if (!prepared) void submit()
    else if (canSubmit && !holding) setConfirming(draftJson)
  }

  /** Review's Edit: the step that holds the setting, or the control itself when Review draws it. */
  function editChoice(to: ComposerStep, id: string) {
    if (to !== 'review') return go(to)
    if (id === 'rigor') setChecksOpen(true)
    else setCostsOpen(true)
    go('review', () => {
      const block = document.querySelector(`[data-composer-step="review"] ${id === 'rigor' ? '[data-check-levels]' : `[data-param="${id}"]`}`)
      const target = block?.querySelector<HTMLElement>('input, [aria-checked="true"], [aria-pressed="true"]') ?? block?.querySelector<HTMLElement>('button')
      target?.scrollIntoView({ block: 'center', behavior: 'smooth' })
      target?.focus({ preventScroll: true })
    })
  }

  function closeRefusal() {
    const run = runRef.current
    // While the run is priced again Run is disabled and cannot take focus: the status
    // line (or the block's heading) that says what it waits for takes it instead. While
    // a retry is being sent Run stays focusable (aria-disabled, "Starting…"), so a retry
    // from the dialog lands on it rather than on a status that still reads "Ready to run".
    const thesis = landing.made ? null : document.querySelector<HTMLElement>('[data-thesis-choice] select')
    // In view before it takes focus, clear of the site's header.
    thesis?.closest('fieldset')?.scrollIntoView({ block: 'center' })
    returnRef.current = run && !run.disabled ? run : thesis ?? statusRef.current ?? summaryHeadingRef.current
    setRefusal(null)
  }

  function onRefusalAction(action: RefusalAction) {
    closeRefusal()
    if (action === 'retry') void submit()
    else if (action === 'review') requestAnimationFrame(() => statusRef.current?.focus())
    else if (action === 'thesis' && step !== 'review') focusThesis()
  }

  // ENG-903: from the moment the draft changes, the quote on screen priced another draft. It is not
  // shown (the total, the card prices, the findings) and its state reads loading until this draft's lands.
  const quoteFresh = quotedDraft === draftJson
  // Inside the server's wait no draft is priced: what is said is the wait, whatever was changed meanwhile.
  const shownState: QuoteState = !quoteNeeded ? 'idle' : quoteFresh ? quoteState : quoteHeld ? 'failed' : 'loading'
  const blocked = quote?.findings.some((f) => f.severity === 'block') ?? false
  const canSubmit = runAllowed({ quoteNeeded, quoteReady: shownState === 'ready' && quote !== null && landing.made, blocked, sending, listUpdating })
  // Ready, but inside the server's wait: Run stays focusable and counts down instead of sending.
  const holding = canSubmit && waitLeft > 0
  const shownQuote = quoteNeeded && quoteFresh && quoteState !== 'failed' ? quote : null
  const later = shownQuote ? holdOutLater(shownQuote, viewer.plan === 'internal') : null
  useEffect(() => {
    if (!focusStatusOnQuote.current) return
    if (shownState === 'failed' || !quoteNeeded) focusStatusOnQuote.current = false
    else if (shownQuote && statusRef.current) {
      focusStatusOnQuote.current = false
      statusRef.current.focus()
    }
  }, [shownQuote, shownState, quoteNeeded, fixTick])
  // The criteria shown are the quote's own, and only once it prices the level on screen.
  const policy = shownQuote ? parseCheckPolicy(shownQuote.checkPolicy) : null
  const shownPolicy = policy && policy.rigor === rigor ? policy : null
  const shownLevels: LevelQuotes | null = !quoteNeeded
    ? null
    : levels && levels.key === levelsKey
      ? levels.quotes
      : { quick: null, standard: null, thorough: null }

  // Asked for and not kept apart, as the quote prices it: the run keeps nothing apart, so no part of the page says it does.
  const notKept = holdout !== null && holdOutNotKept(shownQuote)
  // Review's list of what the test uses, against where a new test starts, whatever this one started from.
  const summary = useMemo(
    () => (draftLink ? reviewRows({ draft, start: startOf(capabilities, capabilities.start), capabilities, job, settings, notKept }) : null),
    [draftLink, draft, capabilities, job, settings, notKept]
  )
  const chosenFeatures = selectedFeatures(capabilities.features.baseColumns, capabilities.features.families, families, capabilities.features.catalogue)
  const rail = railValues({
    job,
    kind,
    assets,
    sentence,
    families,
    features: chosenFeatures.length,
    models: (draft.values.model ?? []).map((m) => MODEL_SHORT[String(m)] ?? labelOf(settingById.get('model')?.options, String(m))),
    values: draft.values,
    rigor,
    holdout: notKept ? null : holdout,
    total: shownQuote ? amountFigure(shownQuote.total) : null,
  })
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
    labelOf: (id, value) => settingById.get(id)?.options?.find((o) => String(o.id) === String(value))?.label ?? null,
    optionBody: (id, key) => {
      if (id !== 'model' && id !== 'bench') return null
      const option = settingById.get(id)?.options?.find((o) => String(o.id) === key)
      if (!option) return null
      return id === 'model' ? <ModelCardBody option={option} viewer={viewer} price={modelCardPrice(key, shownQuote, shownState)} /> : <BenchCardBody option={option} sub={key === 'ticker' ? benchmarkSymbol : BENCH_SUB[key] ?? null} viewer={viewer} />
    },
    symbol: { value: benchmarkSymbol, onChange: setBenchmarkSymbol },
  }
  // On Review of a prepared test the warnings are read in the step, above Run; This run keeps what blocks.
  const quoted = shownQuote ? listedFindings(shownQuote) : []
  const warnings = prepared && step === 'review' ? quoted.filter((f) => f.severity !== 'block') : null
  // Phone only: what Details folds away (lg and up always shows it).
  const runFolded = runOpen ? undefined : 'max-lg:hidden'
  // Composer7 "Locked · plan": the luck block served `locked_plan` to this viewer.
  const luckBlock = capabilities.resultBlocks.find((b) => b.id === LUCK_BLOCK)
  const luckTag = luckBlock ? capabilityTag(luckBlock.availability, viewer) : null
  const luckLocked = luckBlock && luckTag?.tag === 'Locked · plan' ? { rows: new Set(LUCK_ROWS), plan: luckBlock.plan, reason: luckTag.reason } : null
  const at = stepIndex(step)
  const section = sectionOf(capabilities, step)
  const sectionTag = section && section.availability.state !== 'available' ? capabilityTag(section.availability, viewer) : null
  const steps = COMPOSER_STEPS.map((key) => ({ key, label: sectionOf(capabilities, key)?.label ?? STEP_LABEL[key], value: rail[key] }))
  const prev = at > 0 ? COMPOSER_STEPS[at - 1] : null
  const next = at < COMPOSER_STEPS.length - 1 ? COMPOSER_STEPS[at + 1] : null
  // Composer7 draws costs, slippage and the trading moment on Review; they stay served under Rules.
  const costSettings = editorSettings(sectionOf(capabilities, 'rules')).filter((s) => COST_SETTINGS.has(s.id))
  const targetSettings = {
    main: editorSettings(sectionOf(capabilities, 'target')).filter((s) => !BENCH_SETTINGS.has(s.id) && s.id !== 'margin'),
    // The benchmark and its ticker's symbol, drawn inside "A ticker" (ENG-833).
    bench: editorSettings(sectionOf(capabilities, 'target')).filter((s) => BENCH_SETTINGS.has(s.id)),
    margin: editorSettings(sectionOf(capabilities, 'target')).find((s) => s.id === 'margin') ?? null,
  }
  // Composer3: the benchmark's words and place come from the job's served `benchmark_role` (ENG-890).
  const bench = benchmarkBlock(job)
  const benchList = bench ? (
    <div className="min-w-0" data-benchmark-role={bench.role}>
      <SettingsList settings={targetSettings.bench} ctx={{ ...ctx, words: { bench: bench.words } }} split="open" wide={BENCH_WIDE} nest />
    </div>
  ) : null
  const margins = (draft.values.margin ?? []).map(Number)
  // Composer3 "Beats by at least": the served margin, in its slot, only where the benchmark sets the hit (ENG-890).
  const marginSetting = bench?.role === 'defines_target' && targetSettings.margin && settingApplies(targetSettings.margin, choices) ? targetSettings.margin : null
  const costsCompared = costSettings.some((c) => (draft.values[c.id]?.length ?? 0) > 1)
  const ruleSettings = splitRules(editorSettings(sectionOf(capabilities, 'rules')))
  // Composer5 draws the feature delay among the testing fields; Features keeps the rest.
  const featureSettings = editorSettings(sectionOf(capabilities, 'features')).filter((s) => !TESTING_SETTINGS.includes(s.id))
  const modelSettings = splitModel(editorSettings(sectionOf(capabilities, 'model')), editorSettings(sectionOf(capabilities, 'features')))
  const inRun = new Set([...capabilities.features.baseColumns, ...capabilities.features.families.filter((f) => families.includes(f.id)).flatMap((f) => f.columns)])
  // The same three hues the family chips hold (FV-35), so a row's ring matches its chip.
  const featureHues = screenHues(capabilities.features.families.filter((f) => familySelectable(f.id, f.availability)).map((f) => f.id))
  const universeText = listName ? namedUniverse(listName, assets) : universePhrase(kind, assets)

  /** Run test: in This run on every step, and in the step's own actions on Review (Composer7); one at a time. */
  function runButton(variant: 'primary' | 'secondary') {
    return (
      <button
        ref={runRef}
        type="button"
        onClick={pressRun}
        disabled={!canSubmit && !sending}
        aria-disabled={sending || holding ? true : undefined}
        // While the run is sent, the checks' "Ready to run" no longer describes it.
        aria-describedby={sending ? undefined : statusId}
        className={cn(buttonClass({ variant, size: 'md' }), 'disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:cursor-progress aria-disabled:opacity-50')}
        data-composer-run=""
        data-in-person=""
      >
        {sending ? 'Starting…' : START}
        {holding ? <span aria-hidden="true" className="font-mono tabular-nums">&nbsp;· {clockText(waitLeft)}</span> : null}
      </button>
    )
  }

  // ENG-888: where the answer for the stocks on screen stands; a rule's list comes with its spans.
  const spansAnswer: SpansAnswer = !isChosenKind(kind)
    ? { phase: 'answered', spans: ruleList?.priceSpans ?? null }
    : spansPhase === 'failed' ? { phase: 'failed' }
      : spansPhase === 'answered'
        ? chosenAnswer?.outcome === 'unavailable' ? { phase: 'unavailable', availability: chosenAnswer.availability } : { phase: 'answered', spans: chosenList?.priceSpans ?? null }
        : { phase: 'waiting' }
  const pricesRead = pricesOnFileState(spansAnswer, resolved?.priceSpans ?? null, assets, resolved?.dataset?.cutoff ?? null, Number(draft.values.history?.[0] ?? capabilities.limits.historyYears.min))
  // The thesis this run joins: the one the page opened from, or the one chosen for a prepared test.
  const context = prepared ? landing.landing?.context ?? null : initial.context
  const thesisTitle = prepared ? landing.landing?.title ?? null : origin.kind === 'thesis' ? origin.thesisTitle : null
  // ENG-890 U5: what the platform serves this composer; every "Being built" below is a BoardSlot reading it.
  const served = composerServed({
    capabilities,
    settingsRoute: settings !== null,
    describedColumns: chosenFeatures.filter((f) => f.measures !== null).map((f) => f.id),
    priceSpans: pricesRead.state !== 'not-served',
    quote: shownQuote,
    newThesis: thesisId === null,
    context,
    holdout: HOLDOUT_OFFERED || Boolean(start.holdout),
    confidence: job ? confidenceRead ?? 'loading' : null,
  })

  /* ---------- Review's blocks: what each holds is the same however Review lays them out ---------- */
  const costs = costSettings.length > 0 ? (
    <div className="space-y-3" data-review-costs="">
      {summary ? null : <h3 className="text-card-title text-content-primary">Costs</h3>}
      <RoundTrip cost={Number(draft.values.cost?.[0] ?? 0)} slip={Number(draft.values.slip?.[0] ?? 0)} />
      <SettingsList settings={costSettings} ctx={ctx} split="open" />
    </div>
  ) : null
  const costsText = `${orText((draft.values.cost ?? []).map(String))} + ${orText((draft.values.slip ?? []).map(String))} bps`
  const price = shownQuote ? (
    <>
      <WhatRuns quote={shownQuote} reuse={reuse !== null} />
      <PriceBars quote={shownQuote} />
    </>
  ) : null
  const runContext = (
    <RunContext
      variants={shownQuote ? shownQuote.variants : null}
      newThesis={thesisId === null}
      context={context}
      thesisTitle={thesisTitle}
      named={draftLink}
      counted={!draftLink || shownQuote !== null || (!needsPro && noStocks)}
    />
  )
  const checks = (
    <>
      {/* Phone: the checks open from one line that names the chosen stress level (FV-35 length). */}
      <FoldLine label="Checks" value={draftLink ? RIGOR_WORDS[rigor].label : rail.review} phoneOnly open={checksOpen} controls={checksId} onClick={() => setChecksOpen((open) => !open)} data-review-checks-toggle="" />
      <div id={checksId} className={checksOpen ? undefined : 'max-md:hidden'} data-review-checks="">
        <ChecksSection
          rigor={rigor}
          onRigor={setRigor}
          policy={shownPolicy}
          levels={shownLevels}
          levelTag={(level) => {
            const option = settingById.get('rigor')?.options?.find((o) => String(o.id) === level)
            return option ? capabilityTag(option.availability, viewer) : null
          }}
          locked={luckLocked}
        />
      </div>
      <InlineFindings findings={findings.filter((f) => f.setting === 'rigor' || f.setting === 'holdout')} viewer={viewer} />
    </>
  )

  return (
    <ServedProvider value={served}>
    <div className="space-y-6">
      {prepared ? <p className="text-body-sm text-content-muted" data-composer-prepared="">Prepared outside this page. Check it before you run it.</p> : null}
      <section aria-label="Your thesis" className="rounded-md border border-[var(--line)] bg-[var(--surface)] px-5 py-4 sm:px-7" data-composer-sentence="">
        {reuse ? (
          <div className="space-y-2">
            <p className="sentence font-[var(--font-display)] text-[1.35rem] leading-snug text-content-primary">{describeThesis(sentence)}.</p>
            <Tag>Trained model reused</Tag>
          </div>
        ) : (
          <SentenceBuilder
            sentence={sentence}
            onChange={setSentence}
            universe={{ text: universeText, onOpen: () => go('stocks') }}
            optionTag={optionTag}
            phrases={{
              model: { text: orText((draft.values.model ?? []).map((m) => MODEL_WORD[String(m)] ?? String(m))), onOpen: () => go('model') },
              features: { text: familiesText(families), onOpen: () => go('features') },
              buyAt: { text: `${orText((draft.values.conf ?? []).map((v) => `${v}%`))} sure`, onOpen: () => go('rules') },
              costs: { text: costsText, onOpen: () => (draftLink ? editChoice('review', 'cost') : go('review')) },
              compared: { model: (draft.values.model ?? []).length > 1, buyAt: (draft.values.conf ?? []).length > 1, costs: (draft.values.cost ?? []).length + (draft.values.slip ?? []).length > 2 },
            }}
          />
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
            <div className="flex flex-wrap items-center gap-3">
              {sectionTag ? <AvailTag tag={sectionTag.tag} reason={sectionTag.reason} /> : null}
              {/* Composer4: "Open Feature Lab" beside the step's title. */}
              {step === 'features' && !reuse ? <Link href={labHref.features()} className={buttonClass({ variant: 'secondary', size: 'md' })}>Open Feature Lab</Link> : null}
            </div>
          </div>

          <div className="mt-4 space-y-4 sm:mt-6 sm:space-y-6">
            {step === 'job' ? (
              <>
                <JobStep jobs={capabilities.jobs} chosen={job} onPick={pickJob} viewer={viewer} />
                <PhoneFold count={2}>
                  <JobDecides jobs={capabilities.jobs} chosen={job} blocks={capabilities.resultBlocks} />
                  <IdeaChips jobs={capabilities.jobs} />
                </PhoneFold>
              </>
            ) : step === 'stocks' ? (
              <>
                <UniversePicker universes={capabilities.universes} kind={kind} onKind={pickKind} viewer={viewer} />
                {/* Composer2: the list on the left; history and the run size on the right. */}
                <div className="grid gap-6 md:grid-cols-2">
                  <div className="min-w-0 md:col-start-1 md:row-start-1">
                {universe && isChosenKind(kind) ? (
                  <ChosenUniverse universe={universe} assets={assets} onChange={setAssets} inputRef={stockInputRef} onAddRequest={focusStocks} />
                ) : universe ? (
                  <RuleUniverse
                    universe={universe}
                    state={universeState}
                    updating={listUpdating}
                    reference={ruleRef}
                    onRef={setRuleRef}
                    onResolve={() => void follower.resolve(kind, ruleRef)}
                    onUseList={() => pickKind('list')}
                    viewer={viewer}
                  />
                ) : null}
                  </div>
                  {/* FV-35 length: one phone fold for history, prices on file and what is stored; on wider screens its blocks sit in the grid. */}
                  <PhoneFold count={editorSettings(section).length + 2} className="md:contents" keepOpen={editorSettings(section).some((s) => (draft.values[s.id]?.length ?? 0) > 1)}>
                    <div className="min-w-0 space-y-4 md:col-start-2 md:row-start-1">
                      <SettingsList settings={editorSettings(section)} ctx={ctx} phoneOpen={Number.POSITIVE_INFINITY} split="open" />
                      {/* On a phone the run size reads in Your run (Details), not twice (FV-35 length). */}
                      <div className="max-md:hidden">
                        <RunSizeMeter size={size} />
                      </div>
                    </div>
                    {/* Composer2: prices on file and what is stored with the run, side by side. */}
                    <div className="grid gap-6 md:col-span-2 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
                      <PricesOnFile read={pricesRead} viewer={viewer} onRetry={() => spans.retry()} />
                      <StoredWithRun
                        rule={kind === 'sector' || kind === 'country' ? `${UNIVERSE_WORDS[kind]} · ${ruleRef.trim() || 'none chosen'}` : UNIVERSE_WORDS[kind]}
                        tickers={assets}
                        resolved={universeState.phase === 'answered' && universeState.resolution.outcome === 'resolved' ? universeState.resolution.asOf : null}
                      />
                    </div>
                  </PhoneFold>
                </div>
              </>
            ) : step === 'features' ? (
              reuse ? (
                <AsTrained />
              ) : (
                <>
                  <PhoneFold count={1}>
                    <StartFromSet />
                  </PhoneFold>
                  <FamiliesPicker capabilities={capabilities} families={families} onChange={setFamilies} viewer={viewer} />
                  <InlineFindings findings={findings.filter((f) => f.setting === 'families')} viewer={viewer} />
                  <PhoneFold count={2}>
                    <CatalogueBars catalogue={capabilities.features.catalogue} inRun={inRun} families={capabilities.features.families} viewer={viewer} />
                    <SelectedFeatures rows={chosenFeatures} held={featureHues} />
                  </PhoneFold>
                  {/* Composer4: the step's other settings sit behind "Every setting", with what cannot be picked yet. */}
                  {featureSettings.length === 0 ? (
                    <p className="flex items-center justify-end gap-2 text-caption text-content-muted" data-features-every="">
                      Single measures
                      <AvailTag tag={capabilityTag(capabilities.features.chooseColumns, viewer).tag} reason={capabilities.features.chooseColumns.reason} />
                    </p>
                  ) : (
                  <details className="rounded-md border border-[var(--line)]" data-features-every="">
                    <summary className="flex min-h-11 cursor-pointer flex-wrap items-center justify-between gap-2 px-4 text-sm font-medium text-content-primary focus-visible:outline-2 focus-visible:outline-[var(--accent)]">
                      <span>Every setting <span className="font-mono text-caption text-content-muted">{featureSettings.length}</span></span>
                      <span className="flex items-center gap-2 text-caption font-normal text-content-muted">
                        Single measures
                        <AvailTag tag={capabilityTag(capabilities.features.chooseColumns, viewer).tag} reason={capabilities.features.chooseColumns.reason} />
                      </span>
                    </summary>
                    <div className="px-4 pb-2">
                      <SettingsList settings={featureSettings} ctx={ctx} phoneOpen={0} />
                    </div>
                  </details>
                  )}
                </>
              )
            ) : step === 'model' ? (
              reuse ? (
                <AsTrained />
              ) : (
                <>
                  {held ? <HeldSettings againOf={againOf} /> : null}
                  {/* The platform takes settings but their catalogue was not read here: the run's own go back as run, said once. */}
                  {!held && !offered && hyperAsServed && start.hyper && againOf ? (
                    <p className="text-body-sm text-content-muted" data-model-as-run="unread">As this run: its own model settings are sent back unchanged. Their list could not be read here, so they can&rsquo;t be changed now.</p>
                  ) : null}
                  {/* Composer5: the model cards, the model's own settings open, how it is tested, the six testing fields, then every other setting. */}
                  <SettingsList settings={modelSettings.cards} ctx={ctx} wide={WIDE_SETTINGS} elements={MODEL_ELEMENTS} split="open" />
                  <PhoneFold count={(offered && settings && hyper ? 1 : 0) + 2}>
                  {offered && settings && hyper ? (
                    <ModelSettings
                      catalogue={settings}
                      state={hyper}
                      models={draft.values.model ?? []}
                      onChange={(next) => {
                        setHyper(next)
                        setHyperChanged(true)
                      }}
                      asRun={hyperAsServed && againOf ? (start.hyper ? 'own' : 'none') : null}
                      search={settingById.get('search') ?? null}
                      searchCapability={capabilities.search ?? null}
                      searchState={searchState}
                      onSearch={setSearchState}
                      viewer={viewer}
                    />
                  ) : null}
                  <TestingChart
                    historyYears={Number(draft.values.history?.[0] ?? capabilities.limits.historyYears.min)}
                    train={Number(draft.values.train?.[0] ?? 0)}
                    test={Number(draft.values.test?.[0] ?? 0)}
                    embargo={Number(draft.values.embargo?.[0] ?? 0)}
                    holdoutMonths={holdout}
                    notKept={notKept}
                    expanding={String(draft.values.window?.[0] ?? '') === 'expanding'}
                  />
                  <TestingFields
                    settings={modelSettings.testing}
                    ctx={ctx}
                    holdout={holdout}
                    onHoldout={HOLDOUT_OFFERED || start.holdout ? setHoldout : null}
                    holdoutMonths={HOLDOUT_MONTHS}
                  />
                  </PhoneFold>
                  <SettingsList settings={modelSettings.rest} ctx={ctx} split="every" />
                </>
              )
            ) : step === 'review' ? (
              summary ? (
                /* What the test uses, then what is still to be chosen, then what repeats, each behind its line; last, what the platform warns of. */
                <>
                <div className="grid gap-x-8 gap-y-2 md:gap-y-5 xl:grid-cols-2 xl:grid-rows-[auto_1fr]">
                  <div className="min-w-0 space-y-5 xl:col-start-1 xl:row-start-1">
                    {held ? <HeldSettings againOf={againOf} /> : null}
                    <ReviewSummary rows={summary} stocks={assets} onEdit={editChoice} />
                  </div>
                  <div className="flex min-w-0 flex-col gap-2 md:gap-5 xl:col-start-2 xl:row-span-2 xl:row-start-1" data-review-column="">
                    {landing.offered ? <ThesisChoice state={landing} /> : null}
                    {checks}
                  </div>
                  <div className="flex min-w-0 flex-col gap-2 md:gap-3 xl:col-start-1 xl:row-start-2" data-review-column="">
                    {costs ? (
                      <>
                        <FoldLine label="Costs" value={costsText} figure open={costsOpen} controls={costsId} onClick={() => setCostsOpen((open) => !open)} data-review-fold="" />
                        <div id={costsId} hidden={!costsOpen}>{costs}</div>
                      </>
                    ) : null}
                    {job || shownQuote ? (
                      <>
                        <FoldLine label={needsPro ? 'Report' : 'Price and report'} value={shownQuote ? amountText(shownQuote.total, shownQuote.unit) : null} figure open={priceOpen} controls={priceId} onClick={() => setPriceOpen((open) => !open)} data-review-fold="" />
                        <div id={priceId} className="space-y-5" hidden={!priceOpen} data-review-quote="">
                          {price}
                          <ReportShows job={job} blocks={capabilities.resultBlocks} />
                        </div>
                        {later ? <HoldOutLater later={later} /> : null}
                      </>
                    ) : null}
                    {landing.made && (!prepared || thesisId === null || landing.landing) ? runContext : null}
                  </div>
                </div>
                {warnings ? <ReviewWarnings findings={warnings} onFix={applyFix} /> : null}
                </>
              ) : (
              <div className="grid gap-6 xl:grid-cols-2 xl:gap-8">
              <div className="min-w-0 space-y-6">
                {held ? <HeldSettings againOf={againOf} /> : null}
                <YourChoices steps={steps} onEdit={(key) => go(key)} />
                {/* Costs and the trading moment sit under the choices, so the two columns end together (FV-35).
                    On a phone the report and the costs open from one "Show N more". */}
                <PhoneFold count={(job ? 1 : 0) + (costs ? 1 : 0)} keepOpen={costsOpen || costsCompared}>
                  <ReportShows job={job} blocks={capabilities.resultBlocks} />
                  {costs}
                </PhoneFold>
                {shownQuote ? (
                  <>
                    <FoldLine label="Price" value={amountText(shownQuote.total, shownQuote.unit)} figure phoneOnly open={priceOpen} controls={priceId} onClick={() => setPriceOpen((open) => !open)} data-review-quote-toggle="" />
                    <div className={cn('grid gap-6 md:grid-cols-2 xl:grid-cols-1', !priceOpen && !later && 'max-md:hidden')} data-review-quote="">
                      <div id={priceId} className={cn('grid gap-6 md:contents', !priceOpen && 'max-md:hidden')}>{price}</div>
                      {/* Under the price on a wide screen; on a phone it reads without opening the price. */}
                      {later ? <HoldOutLater later={later} className="-mt-4 md:col-start-2 xl:col-start-1" /> : null}
                    </div>
                  </>
                ) : null}
                {runContext}
              </div>
              {/* Composer7: the checks in the right column, at the board's width. */}
              <div className="min-w-0 space-y-6">{checks}</div>
              </div>
              )
            ) : step === 'target' ? (
              <>
                {/* Composer3: classes and the margin on the left; the horizon and what a hit means on the right; a benchmark that sets the hit under it; then the base rate. */}
                <div className="grid gap-x-8 gap-y-4 md:grid-cols-2">
                  <div className="min-w-0 space-y-4 md:col-start-2 md:row-start-1">
                    <SettingsList settings={targetSettings.main} ctx={ctx} split="open" wide={new Set(targetSettings.main.map((t) => t.id))} />
                  </div>
                  {/* "Hit means" runs the width of the step, under both columns. */}
                  {job ? (
                    <div className="min-w-0 md:col-span-2 md:row-start-2">
                      <HitMeans text={hitRule(sentence.does, sentence.benchmark === 'ticker' ? benchmarkSymbol ?? 'the ticker' : benchmarkWord(sentence.benchmark), sentence.gains[0] ?? null, sentence.losses[0] ?? null, margins) ?? job.question} onChangeJob={() => go('job')} />
                    </div>
                  ) : null}
                  {bench?.place === 'hit' ? <div className="min-w-0 md:col-span-2 md:row-start-3">{benchList}</div> : null}
                  {/* FV-35 length: one phone fold for the classes, the margin and the past hit rate; on wider screens its blocks sit in the grid. */}
                  <PhoneFold count={marginSetting ? 3 : 2} className="md:contents" keepOpen={(draft.values.margin?.length ?? 0) > 1}>
                    <div className="min-w-0 space-y-4 md:col-start-1 md:row-start-1">
                      <ClassesRow job={job} onChooseJob={() => go('job')} />
                      {marginSetting ? (
                        <BoardSlot element="composer-target.beats-by" placeholder={{ kind: 'block', height: 76, label: 'Beats by at least', text: 'How far above the benchmark a hit must land.' }}>
                          {() => (
                            <div className="min-h-[97px] lg:min-h-[76px]" data-board-element="composer-target.beats-by" data-setting-row="margin">
                              <SettingRow setting={marginSetting} ctx={ctx} />
                            </div>
                          )}
                        </BoardSlot>
                      ) : null}
                    </div>
                    <div className={cn('min-w-0 md:col-span-2 md:pt-2', bench?.place === 'hit' ? 'md:row-start-4' : 'md:row-start-3')}>
                      <PastHitRate />
                    </div>
                  </PhoneFold>
                </div>
                {/* A benchmark that only judges the result: its own quieter block, after a rule. */}
                {bench?.place === 'after' ? (
                  <div className="border-t border-[var(--line)] pt-6">
                    <OfficialComparison
                      name={sentence.benchmark === 'ticker' ? benchmarkSymbol ?? 'not chosen' : sentence.benchmark === 'cash' ? 'none' : benchmarkWord(sentence.benchmark)}
                      later={job?.resultBlocks.includes('context.comparisons') ?? false}
                      needed={symbolNeeded || findings.some((f) => BENCH_SETTINGS.has(f.setting))}
                    >
                      {benchList}
                    </OfficialComparison>
                  </div>
                ) : null}
              </>
            ) : step === 'rules' ? (
              <>
                {/* Composer6: the chart first, then the rules on confidence, the positions, and every other setting. */}
                <PhoneFold count={1}>
                  <ConfidenceChart
                    read={job ? confidenceRead ?? 'loading' : null}
                    onRetry={retryConfidence}
                    onChooseJob={() => go('job')}
                    rules={{
                      minHold: Number(draft.values.minhold?.[0] ?? 0),
                      cooldown: Number(draft.values.cool?.[0] ?? 0),
                      // The engine's hysteresis needs a probability (finance-backend `model_lab_compiler.py`).
                      probability: String(draft.values.model?.[0] ?? '') !== 'ridge' && String(draft.values.label?.[0] ?? '') !== 'barrier',
                      ridge: String(draft.values.model?.[0] ?? '') === 'ridge',
                      barrier: String(draft.values.label?.[0] ?? '') === 'barrier',
                      decay: String(draft.values.decay?.[0] ?? 'ignore'),
                      regime: String(draft.values.regime?.[0] ?? 'any'),
                    }}
                    buyAt={(draft.values.conf ?? []).map(Number)}
                    sellBelow={Number(draft.values.exitgap?.[0] ?? 50)}
                    smooth={Number(draft.values.smooth?.[0] ?? 1)}
                  />
                </PhoneFold>
                <SettingsList settings={ruleSettings.rules} ctx={ctx} split="open" />
                <PhoneFold count={1}>
                  <PositionsGroup settings={ruleSettings.positions} ctx={ctx} />
                </PhoneFold>
                <SettingsList settings={ruleSettings.rest} ctx={ctx} split="every" />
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
            ) : !needsPro ? (
              // Composer7: on Review, Run test is the step's own last action; This run then keeps Save draft only.
              runButton('primary')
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

            {!needsPro && shownQuote ? (
              <p className={cn('flex items-baseline gap-2 text-content-primary', shownState === 'loading' && 'opacity-60')} data-composer-total="">
                <span className="font-mono text-[1.75rem] leading-none tabular-nums">{amountFigure(shownQuote.total)}</span>
                <span className="text-sm text-content-muted">{shownQuote.total === 1 ? shownQuote.unit.one : shownQuote.unit.many}</span>
              </p>
            ) : !needsPro && quote && shownState === 'loading' ? (
              // A price was on screen for the draft before: its line keeps its place while this draft's is asked.
              <p className="flex items-baseline gap-2" data-composer-total="loading" aria-hidden="true">
                <Skeleton className="h-7 w-28" />
              </p>
            ) : null}
            {needsPro ? (
              <>
                {/* Phone (FV-35 length): one line and its link; the gate itself opens with Details. */}
                <p className="flex flex-wrap items-center justify-between gap-2 text-sm font-medium text-content-primary lg:hidden" data-composer-status="pro">
                  {stateCopy('lab.composer.pro').title}
                  <Link href="/pricing" className={buttonClass({ variant: 'secondary', size: 'sm' })}>{stateCopy('lab.composer.pro').primary}</Link>
                </p>
                <div className={runFolded}>
                  <ProGate />
                </div>
              </>
            ) : held ? (
              <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-content-primary" id={statusId} data-composer-status="settings-held">
                <FindingMark severity="block" size="sm" />
                {HELD_TITLE}
              </p>
            ) : noStocks ? (
              <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-content-primary" id={statusId} data-composer-status="no-stocks">
                <FindingMark severity="block" size="sm" />
                Stocks needed
                <button type="button" onClick={focusStocks} className={cn(buttonClass({ variant: 'secondary', size: 'sm' }), 'ml-auto')}>Add a stock</button>
              </p>
            ) : symbolNeeded ? (
              <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-content-primary" id={statusId} data-composer-status="symbol-needed">
                Pick the benchmark ticker
                <button type="button" onClick={focusSymbol} className={cn(buttonClass({ variant: 'secondary', size: 'sm' }), 'ml-auto')}>Pick a ticker</button>
              </p>
            ) : familyNeeded ? (
              <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-content-primary" id={statusId} data-composer-status="family-needed">
                <FindingMark severity="block" size="sm" />
                Features needed
                <button type="button" onClick={focusFamilies} className={cn(buttonClass({ variant: 'secondary', size: 'sm' }), 'ml-auto')}>Add a family</button>
              </p>
            ) : shownState === 'failed' ? (
              <QuoteFailed
                state={quoteFailure ? quoteStateId(quoteFailure, draftLink) : 'lab.composer.quote.failed'}
                wait={waitText(quoteFailure?.retryAfter ?? null)}
                left={quoteLeft}
                onRetry={() => setQuoteAttempt((n) => n + 1)}
                onChange={(state) => (state === 'lab.composer.quote.refused' ? go('review', () => stepHeadingRef.current?.focus()) : focusCompared())}
              />
            ) : (
              <div className={cn('space-y-3', (shownState === 'loading' || listUpdating) && shownQuote && 'opacity-60')} aria-busy={shownState !== 'ready' || listUpdating}>
                {shownQuote ? (
                  <div className="space-y-3" aria-live="polite">
                    {landing.made || blocked ? (
                      <FindingStatus findings={shownQuote.findings} statusRef={statusRef} id={statusId} />
                    ) : (
                      <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-content-primary" ref={statusRef} tabIndex={-1} id={statusId} data-composer-status="thesis-needed">
                        Thesis not chosen
                        <button type="button" onClick={focusThesis} className={cn(buttonClass({ variant: 'secondary', size: 'sm' }), 'ml-auto')}>Choose</button>
                      </p>
                    )}
                    <p className={cn('font-mono text-caption tabular-nums text-content-primary', runFolded)} data-composer-variants="">{quoteCountText(shownQuote)}</p>
                    <DuplicatesPanel quote={shownQuote} onChange={focusCompared} />
                    {/* A blocking finding stays in view with its fix; its detail and the notes fold into Details on a phone (FV-35). */}
                    <div className={shownQuote.findings.some((f) => f.severity === 'block') ? undefined : runFolded}>
                      <FindingList findings={warnings ? quoted.filter((f) => f.severity === 'block') : quoted} onFix={applyFix} fold={runFolded} />
                    </div>
                  </div>
                ) : (
                  <QuoteSkeleton />
                )}
              </div>
            )}

            <div id={runDetailsId} className={cn('space-y-4 border-t border-[var(--line)] pt-4', runFolded)} data-composer-run-details="">
              {/* Desktop draws the meter in the Stocks step; the side card keeps the three counts (Composer2). */}
              <div className="lg:hidden"><RunSizeMeter size={size} /></div>
              <dl className="divide-y divide-[var(--line)] border-y border-[var(--line)] text-sm" data-composer-counts="">
                {([['Stocks', assets.length], ['Stock-years', size.used], ['Variants', shownQuote ? shownQuote.variants : variants]] as const).map(([label, value]) => (
                  <div key={label} className="flex items-baseline justify-between py-2">
                    <dt className="text-content-muted">{label}</dt>
                    <dd className="m-0 font-mono tabular-nums text-content-primary">{value}</dd>
                  </div>
                ))}
              </dl>
            </div>

            {needsPro ? null : (
              <SpendFold folded={draftLink && (step === 'review' || prepared) ? runFolded : null}>
              <div className="space-y-4 border-t border-[var(--line)] pt-4" data-composer-spend="">
                {/* The balance sits where it is spent, right above Run (FV-29). On a phone it opens with Details. */}
                <div className={runFolded}>
                  <AllowanceBar quota={quota} total={shownQuote ? shownQuote.total : null} />
                </div>
                <div className={cn('flex items-center gap-3', step === 'review' || prepared ? 'justify-end' : 'justify-between')}>
                {/* A prepared test runs from Review alone, where all it uses is read. */}
                {step === 'review' || prepared ? null : runButton('secondary')}
                {/* No drafts route is served: the control stays in place, off, with its reason (builder §4). */}
                <button type="button" aria-disabled="true" title="Saving drafts is being built" className="min-h-11 cursor-not-allowed font-mono text-caption text-content-muted" data-composer-save-draft="">
                  Save draft
                </button>
                </div>
              </div>
              </SpendFold>
            )}
            <p className="text-caption text-content-muted">Past prices. Not a forecast.</p>
          </Card>
        </aside>

      </div>

      {prepared && shownQuote ? (
        <ConfirmRun
          open={confirming !== null && confirming === draftJson}
          quote={shownQuote}
          quota={quota}
          returnFocusRef={runRef}
          onClose={() => setConfirming(null)}
          onConfirm={() => {
            setConfirming(null)
            void submit()
          }}
        />
      ) : null}
      <RefusalDialog
        refusal={refusal}
        prepared={prepared}
        waitLeft={waitLeft}
        periodEnd={quota.periodEndsAt}
        signInBack={prepared ? ARRIVAL_PATH : labHref.newThesis()}
        id={dialogId}
        returnFocusRef={returnRef}
        onClose={closeRefusal}
        onAction={onRefusalAction}
      />
    </div>
    </ServedProvider>
  )
}

/** Settings served under Rules that Composer7 draws on Review, next to the price. */
const COST_SETTINGS: ReadonlySet<string> = new Set(['cost', 'slip', 'exec'])

/** Composer3: the benchmark cards run the full width of their block. */
const BENCH_WIDE: ReadonlySet<string> = new Set(['bench'])
/** The benchmark and the symbol of its "A ticker" option (ENG-833): drawn together, the symbol inside the option. */
const BENCH_SETTINGS: ReadonlySet<string> = new Set(['bench', 'benchmark_symbol'])

/** Composer5: the model's choice spans the step as cards. */
const WIDE_SETTINGS: ReadonlySet<string> = new Set(['model'])
/** Composer5's testing fields, in the board's order (served ids). */
const TESTING_SETTINGS: readonly string[] = ['train', 'test', 'embargo', 'lag', 'window']

/** Composer5: the model choice (cards), the testing fields (with Features' delay), and every other model setting. */
function splitModel(model: readonly CapabilitySetting[], features: readonly CapabilitySetting[]) {
  const all = [...model, ...features]
  return {
    cards: model.filter((s) => s.id === 'model'),
    testing: TESTING_SETTINGS.flatMap((id) => all.filter((s) => s.id === id)),
    rest: model.filter((s) => s.id !== 'model' && !TESTING_SETTINGS.includes(s.id)),
  }
}
const MODEL_ELEMENTS = { model: 'composer-model.model-cards' } as const

/**
 * Composer6's groups from the served Rules section: the rules on confidence and the positions,
 * in board order, then every other served setting (a setting the board does not name included).
 */
function splitRules(settings: readonly CapabilitySetting[]) {
  const pick = (ids: readonly string[]) => ids.flatMap((id) => settings.filter((s) => s.id === id))
  const rules = pick(RULE_SETTINGS)
  const positions = pick(POSITION_SETTINGS)
  const named = new Set<string>([...RULE_SETTINGS, ...POSITION_SETTINGS, ...COST_SETTINGS])
  return { rules, positions, rest: settings.filter((s) => !named.has(s.id)) }
}

/** The model as the sentence says it (Composer1): "A gradient-boosting model reads…". */
const MODEL_WORD: Readonly<Record<string, string>> = {
  logit: 'logistic-regression',
  ridge: 'ridge',
  knn: 'nearest-neighbours',
  svm: 'support-vector',
  forest: 'random-forest',
  gbm: 'gradient-boosting',
}

/** "momentum, volatility and liquidity"; "my" features until a family is chosen, as the stocks read "my stocks". */
function familiesText(families: readonly string[]): string {
  const words = families.map((f) => f.toLowerCase())
  if (words.length === 0) return 'my'
  return words.length === 1 ? words[0] : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`
}

function copyValues(values: Draft['values']): Record<string, ParamValue[]> {
  return Object.fromEntries(Object.entries(values).map(([id, list]) => [id, [...list]]))
}

function labelOf(options: readonly { id: string | number; label: string | null }[] | null | undefined, id: string): string {
  return options?.find((o) => String(o.id) === id)?.label ?? id
}

/** Without a Run button in it, the spend block has nothing left to show on a phone until Details opens. */
function SpendFold({ folded, children }: { folded: string | null | undefined; children: React.ReactNode }) {
  return folded === null ? children : <div className={folded}>{children}</div>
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
          <li key={s.key} className="grid grid-cols-[1.5rem_6rem_minmax(0,1fr)_auto] items-center gap-3 py-1.5 text-sm">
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

/** The model settings on screen first: the draft's own, or the catalogue's default for a new test. A whole draft without any has no preset. */
function startHyper(settings: SettingsCatalogue, start: Draft, whole: boolean): HyperState {
  const own = start.hyper
  if (own && (whole || presetSpec(settings, own.preset))) return { preset: own.preset, values: own.values }
  return whole ? { preset: '', values: {} } : initialHyper(settings)
}

/**
 * The draft's own `hyper`, as served (BE-41): its catalogue version, preset and values, kept for
 * the models the draft still runs (the platform refuses settings of a model it does not run).
 * Null when it had none: a draft without `hyper` is the library-default job.
 */
function servedHyper(start: Draft, models: readonly ParamValue[]): ReturnType<typeof hyperBlock> {
  const block = start.hyper
  if (!block) return null
  const runs = new Set(models.map(String))
  const values = Object.fromEntries(Object.entries(block.values).filter(([key]) => runs.has(key.split('.')[0])))
  return { catalogue: block.catalogue, preset: block.preset, values }
}

function withHyper(block: ReturnType<typeof hyperBlock>): Pick<Draft, 'hyper'> {
  return block ? { hyper: block } : {}
}

/** ENG-828: the `search` block only while it is on and the platform serves it enabled. */
function withSearch(block: ReturnType<typeof searchBlock>): Pick<SearchDraft, 'search'> {
  return block ? { search: block } : {}
}

/** Where Pro opens the run: the run block a Pro reader sees, made up and blurred, under the prompt that opens it. */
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

const HELD_TITLE = "This run's model settings can't be sent now"

/**
 * BE-41 + ENG-836: Test again reuses every setting. A run that searched its model settings,
 * while the search cannot be used now, is not offered: running it would train a different
 * model. Said on Model, Review and This run.
 */
function HeldSettings({ againOf }: { againOf: string | null }) {
  return (
    <div role="note" className="space-y-1 rounded-md border border-[var(--line)] bg-[var(--surface-soft)] px-4 py-3" data-again-held="">
      <p className="flex items-center gap-2 text-sm font-medium text-content-primary">
        <FindingMark severity="block" size="sm" />
        {HELD_TITLE}
      </p>
      <p className="text-body-sm text-content-muted">
        {againOf
          ? 'A new run starts from every setting of this one. The model settings it used aren’t taken right now, so running it would train a different model. It can run once they are.'
          : 'The model settings in this test aren’t taken right now. It can run once they are.'}
      </p>
      {againOf ? <Link href={labHref.run(againOf)} className="inline-block text-sm text-content-primary underline underline-offset-4">Open the run</Link> : null}
    </div>
  )
}

/** The quote's place when it did not come. A draft refused as it is leads to its values: the same draft would only be refused again. */
function QuoteFailed({ state, wait, left, onRetry, onChange }: { state: StateId; wait: string; left: number; onRetry: () => void; onChange: (state: StateId) => void }) {
  const waits = state === 'lab.composer.quote.rate-limited'
  const copy = stateCopy(state, waits ? { wait } : undefined)
  return (
    <>
    <PromptPanel
      surface={copy.surface}
      status={copy.status}
      statusLabel={copy.statusLabel}
      title={copy.title}
      description={copy.description}
      actions={waits
        ? <WaitButton left={left} label={copy.primary!} className={buttonClass({ size: 'sm' })} onPress={onRetry} />
        : <button type="button" onClick={state === 'lab.composer.quote.failed' ? onRetry : () => onChange(state)} className={buttonClass({ size: 'sm' })}>{copy.primary}</button>}
    />
    {waits ? <WaitOver left={left} /> : null}
    </>
  )
}

/** Try again after the server asked for a wait (Retry-After): off, and says how long, until it is over. It stays focusable. */
function WaitButton({ left, label, className, onPress, ref }: { left: number; label: string; className: string; onPress: () => void; ref?: React.Ref<HTMLButtonElement> }) {
  const waiting = left > 0
  return (
    <button
      ref={ref}
      type="button"
      aria-disabled={waiting ? true : undefined}
      data-wait={waiting ? left : undefined}
      onClick={() => {
        if (!waiting) onPress()
      }}
      className={cn(className, 'aria-disabled:cursor-not-allowed aria-disabled:opacity-60')}
    >
      {label}
      {waiting ? <span aria-hidden="true" className="font-mono tabular-nums">&nbsp;· {clockText(left)}</span> : null}
    </button>
  )
}

const ACTION_HREF: Readonly<Partial<Record<RefusalAction, string>>> = {
  plans: '/pricing',
  plan: '/account/plan',
  runs: labHref.runs(),
  theses: labHref.home(),
}

/** Why a run did not start, with the wait the server asks for. */
type RefusedRun = Refusal & Readonly<{ retryAfter: number | null }>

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
  prepared,
  waitLeft,
  periodEnd,
  signInBack,
  id,
  returnFocusRef,
  onClose,
  onAction,
}: {
  refusal: RefusedRun | null
  /** The thesis of a prepared test is chosen on the page behind. */
  prepared: boolean
  /** Seconds left of the server's wait (Retry-After); 0 when there is none. */
  waitLeft: number
  periodEnd: string | null
  /** Where a reader whose session ended comes back to. */
  signInBack: string
  id: string
  returnFocusRef: React.RefObject<HTMLElement | null>
  onClose: () => void
  onAction: (action: RefusalAction) => void
}) {
  const primaryRef = useRef<HTMLElement>(null)
  const renews = formatDay(periodEnd)
  const shown: RefusedRun = refusal ?? new ModelLabError('upstream')
  const copy = stateCopy(refusalStateId(shown, renews, prepared), {
    wait: shown.code === 'quota' ? `on ${renews ?? ''}` : waitText(shown.retryAfter),
  })
  const action = refusalAction(shown, prepared)
  const href = action === 'sign-in' ? `/sign-in?redirect_url=${encodeURIComponent(signInBack)}` : ACTION_HREF[action]
  // Try again stays focusable through the wait, so the dialog still opens on it.
  const left = action === 'retry' ? waitLeft : 0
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
            <WaitButton ref={primaryRef as React.RefObject<HTMLButtonElement>} left={left} label={copy.primary} className={buttonClass()} onPress={() => onAction(action)} />
          )
        }
      />
      {/* Inside the dialog, so a screen reader in it hears the wait end. */}
      <WaitOver left={left} />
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
