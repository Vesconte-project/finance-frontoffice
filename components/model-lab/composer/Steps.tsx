'use client'

import { useId, useRef, useState } from 'react'
import { buttonClass } from '@/components/ui/Button'
import StatePrompt from '@/components/ui/StatePrompt'
import ParamEditor from '@/components/model-lab/ParamEditor'
import StockPicker from '@/components/model-lab/StockPicker'
import AvailTag from '@/components/model-lab/frame/AvailTag'
import FamilyMark from '@/components/model-lab/frame/FamilyMark'
import { screenHues } from '@/lib/model-lab/frame'
import { FindingMark } from '@/components/model-lab/composer/TestQuote'
import { JobGlyph } from '@/components/model-lab/composer/BoardParts'
import { capabilityTag, type Capabilities, type CapabilityAvailability, type CapabilityJob, type CapabilitySetting, type CapabilityUniverse } from '@/lib/model-lab/capabilities'
import type { Availability } from '@/lib/model-lab/availability'
import type { ParamValue, Plan } from '@/lib/model-lab/contract'
import {
  UNIVERSE_WORDS,
  bindingOf,
  childSettings,
  doesOfJob,
  familySelectable,
  isChosenKind,
  splitSettings,
  jobAvailability,
  jobSelectable,
  optionAvailability,
  paramFromSetting,
  settingApplies,
  shownValues,
  splitJobs,
  universeSelectable,
  unsendableAvailability,
  PHONE_OPEN_SETTINGS,
  PHONE_OPEN_TILES,
  PHONE_OPEN_UNIVERSES,
  phoneFolded,
  type InlineFinding,
  type RunSize,
  type SentenceField,
} from '@/lib/model-lab/composer-steps'
import type { ConstraintChoices, Scalar } from '@/lib/model-lab/capabilities'
import BoardSlot from './BoardSlot'
import SegmentedControl from '@/components/ui/SegmentedControl'
import { BOARD_WORDS, OFF_REASON_FALLBACK, POSITION_SETTINGS, SETTING_PICKS, TRACK_SETTINGS, offReason, onlyForOtherJob, type BoardWords } from '@/lib/model-lab/composer-board'
import type { UniverseKind } from '@/lib/model-lab/read-models'
import { MEMBERS_TODAY, droppedReasonText, kindLimitLine, limitLine, type UniverseResolution } from '@/lib/model-lab/universes'
import type { ThesisSentence } from '@/lib/model-lab/thesis-sentence'
import { formatDay } from '@/lib/format-date'
import { cn } from '@/lib/utils'

/*
 * The step bodies of the composer (FO-3). Each draws its controls from the capabilities
 * payload; the composer (`Composer.tsx`) owns the draft and passes the setters.
 */

type Viewer = Readonly<{ plan: Plan }>

const tagOf = (availability: CapabilityAvailability, viewer: Viewer): Availability => capabilityTag(availability, viewer)

/**
 * Phone only (below md): opens the items a step folds away to keep its length (FV-35). It stays
 * in place as "Show fewer", so focus never falls to the page. Nothing is folded at md and up.
 */
export function PhoneMore({ folded, open, onToggle, controls, board }: { folded: number; open: boolean; onToggle: () => void; controls: string; board?: boolean }) {
  if (folded === 0) return null
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-controls={controls}
      onClick={onToggle}
      data-phone-more=""
      data-board-more={board ? '' : undefined}
      className={cn(board && '-mt-2', 'flex min-h-11 w-full cursor-pointer items-center justify-center rounded-md border border-[var(--line)] text-sm text-content-primary hover:border-[var(--line-strong)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] md:hidden')}
    >
      {open ? 'Show fewer' : `Show ${folded} more`}
    </button>
  )
}

/** The class that folds item `index` on a phone, unless the reader opened the list. */
function foldClass(folded: ReadonlySet<number>, index: number, open: boolean): string | undefined {
  return !open && folded.has(index) ? 'max-md:hidden' : undefined
}

/** A tile or card of one choice: its words, its tag, and its line of reason when it cannot be picked. */
function ChoiceTile({
  title,
  sub,
  tag,
  chosen,
  onPick,
  extra,
  data,
  className,
}: {
  title: string
  sub?: string | null
  tag: Availability
  chosen: boolean
  onPick: () => void
  extra?: React.ReactNode
  data?: Record<string, string>
  className?: string
}) {
  const off = !tag.selectable
  return (
    <li className={cn('min-w-0', className)}>
      <button
        type="button"
        aria-pressed={chosen}
        disabled={off}
        onClick={onPick}
        {...data}
        className={cn(
          'flex h-full w-full flex-col items-start gap-1 rounded-md border px-3 py-3 text-left sm:min-h-24 sm:px-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]',
          chosen ? 'border-[var(--accent)] bg-[var(--surface-soft)]' : 'border-[var(--line)] bg-[var(--surface)]',
          off ? 'cursor-not-allowed border-dashed' : 'cursor-pointer hover:border-[var(--line-strong)]'
        )}
      >
        <span className="flex w-full items-center gap-2">
          {off ? null : (
            <span aria-hidden="true" className={cn('inline-block h-3 w-3 shrink-0 rounded-full border', chosen ? 'border-[var(--accent)] bg-[var(--accent)]' : 'border-[var(--line-strong)]')} />
          )}
          <span className="text-sm font-medium text-content-primary">{title}</span>
        </span>
        {sub ? <span className="text-caption text-content-muted">{sub}</span> : null}
        {extra}
        <span className="mt-auto flex flex-wrap items-center gap-2 pt-2">
          <AvailTag tag={tag.tag} reason={off ? null : tag.reason} />
        </span>
        {/* The served reason, whole (writer: never cut mid-sentence). */}
        {off && tag.reason ? <span className="text-caption text-content-muted">{tag.reason}</span> : null}
      </button>
    </li>
  )
}

/**
 * Phone only: a step's board blocks past its settings fold behind one "Show N more", so the
 * step keeps one screen plus one fold (FV-35). They stay in place, one tap away; md and up
 * draw them open.
 */
export function PhoneFold({ count, children, className, keepOpen = false }: { count: number; children: React.ReactNode; className?: string; keepOpen?: boolean }) {
  const [opened, setOpen] = useState(false)
  // A fold holding a setting compared over several values stays open, so "Change values" can reach it.
  const open = opened || keepOpen
  const id = useId()
  return (
    <>
      {keepOpen ? null : <PhoneMore folded={count} open={open} onToggle={() => setOpen((o) => !o)} controls={id} board />}
      <div id={id} className={cn('space-y-4 sm:space-y-6', !open && 'max-md:hidden', className)} data-phone-fold="">
        {children}
      </div>
    </>
  )
}

/* ---------- step 1: the job ---------- */

export function JobStep({ jobs, chosen, onPick, viewer }: { jobs: readonly CapabilityJob[]; chosen: CapabilityJob | null; onPick: (job: CapabilityJob) => void; viewer: Viewer }) {
  const { cards, open } = splitJobs(jobs)
  const [more, setMore] = useState(false)
  const listId = useId()
  const openId = useId()
  const folded = phoneFolded(cards.length, PHONE_OPEN_TILES, [cards.findIndex((j) => j.id === chosen?.id)])
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <ul id={listId} className={cn('grid grid-cols-2 gap-2 sm:gap-3', cards.length > 8 ? 'xl:grid-cols-5' : 'xl:grid-cols-4')} aria-label="Jobs">
          {cards.map((job, index) => {
            // Served available but not pickable here reads "Not yet" with its reason (jobAvailability).
            const tag = tagOf(jobAvailability(job), viewer)
            const selectable = jobSelectable(job)
            return (
              <ChoiceTile
                key={job.id}
                title={job.name}
                sub={job.question}
                tag={selectable ? tag : { ...tag, selectable: false }}
                chosen={chosen?.id === job.id}
                onPick={() => onPick(job)}
                extra={<JobGlyph job={job.id} />}
                data={{ 'data-job': job.id }}
                className={foldClass(folded, index, more)}
              />
            )
          })}
        </ul>
        {/* One "Show N more" on a phone opens the other jobs and the open questions (FV-35 length). */}
        <PhoneMore folded={folded.size + (folded.size > 0 ? open.length : 0)} open={more} onToggle={() => setMore((m) => !m)} controls={folded.size > 0 && open.length > 0 ? `${listId} ${openId}` : listId} />
      </div>
      {open.length > 0 ? (
        <div id={openId} className={cn(folded.size > 0 && !more && 'max-md:hidden')}>
          <h3 className="text-label-sm font-medium text-content-primary">Open questions</h3>
          <ul className="mt-2 divide-y divide-[var(--line)] border-y border-[var(--line)]">
            {open.map((job) => {
              const tag = tagOf(job.availability, viewer)
              return (
                <li key={job.id} className="grid gap-1 py-3 sm:grid-cols-[10rem_minmax(0,1fr)_auto] sm:items-center sm:gap-4" data-job={job.id}>
                  <span className="text-sm text-content-primary">{job.name}</span>
                  <span className="text-caption text-content-muted">{job.question}</span>
                  <AvailTag tag={tag.tag} reason={tag.reason} />
                </li>
              )
            })}
          </ul>
        </div>
      ) : null}
    </div>
  )
}

/* ---------- inline constraints ---------- */

export function InlineFindings({ findings, viewer }: { findings: readonly InlineFinding[]; viewer: Viewer }) {
  if (findings.length === 0) return null
  return (
    <ul className="mt-2 space-y-1.5" data-inline-findings="">
      {findings.map((f) => (
        <li key={`${f.setting}:${f.reasonCode}:${f.message}`} className="flex flex-wrap items-center gap-2 text-caption text-content-primary" data-inline-finding={f.effect}>
          <FindingMark severity={f.effect === 'block' ? 'block' : 'warn'} size="sm" />
          <span className="min-w-0">{f.message}</span>
          {f.availability ? <AvailTag tag={tagOf(f.availability, viewer).tag} reason={f.availability.reason} /> : null}
        </li>
      ))}
    </ul>
  )
}

/* ---------- generic settings (Target, Features, Model, Rules, Stocks' history) ---------- */

export type SettingsContext = Readonly<{
  viewer: Viewer
  sentence: ThesisSentence
  values: Readonly<Record<string, readonly ParamValue[]>>
  choices: ConstraintChoices
  findings: readonly InlineFinding[]
  several: ReadonlySet<string>
  onSentence: (field: SentenceField, next: readonly ParamValue[]) => void
  onValues: (param: string, next: ParamValue[]) => void
  onSeveral: (id: string, on: boolean) => void
  /** The served label of a setting's value (Composer0 "Off for this setup" reasons); null when none is served. */
  labelOf?: (setting: string, value: Scalar) => string | null
  /** What a setting's option card shows under its name (Composer5 model cards); null keeps tiles. */
  optionBody?: (setting: string, key: string) => React.ReactNode | null
  /** Words that replace the board's for a setting here (Composer3: the benchmark's, from its served role). */
  words?: Readonly<Record<string, BoardWords>>
  /** The benchmark ticker's symbol (served `benchmark_symbol`, kind `symbol`): picked with the stock search. */
  symbol?: Readonly<{ value: string | null; onChange: (next: string | null) => void }>
}>

function valuesFor(setting: CapabilitySetting, ctx: SettingsContext): readonly ParamValue[] {
  const binding = bindingOf(setting)
  if (binding.kind === 'sentence') {
    const v = ctx.sentence[binding.field]
    return Array.isArray(v) ? (v as readonly ParamValue[]) : [v as ParamValue]
  }
  if (binding.kind === 'values') return shownValues(setting, ctx.values)
  return []
}

export function SettingRow({ setting, ctx, nested }: { setting: CapabilitySetting; ctx: SettingsContext; nested?: ReadonlyMap<string, readonly CapabilitySetting[]> }) {
  const param = paramFromSetting(setting)
  const findings = ctx.findings.filter((f) => f.setting === setting.id)
  if (setting.kind === 'symbol' && setting.draft === 'benchmark_symbol' && setting.availability.state === 'available' && ctx.symbol) {
    return <SymbolSetting setting={setting} symbol={ctx.symbol} words={ctx.words?.[setting.id] ?? BOARD_WORDS[setting.id]} findings={findings} viewer={ctx.viewer} />
  }
  if (!param) {
    const availability = unsendableAvailability(setting)
    const tag = tagOf(availability, ctx.viewer)
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--line)] py-4 first:border-t-0" data-param={setting.id} data-unsendable="">
        <h3 className="text-card-title text-content-primary">{setting.label ?? BOARD_WORDS[setting.id]?.label ?? setting.id}</h3>
        <AvailTag tag={tag.tag} reason={tag.reason} />
        {tag.reason ? <p className="w-full text-caption text-content-muted">{tag.reason}</p> : null}
      </div>
    )
  }
  const binding = bindingOf(setting)
  const words = ctx.words?.[setting.id] ?? BOARD_WORDS[setting.id]
  const cards = Boolean(ctx.optionBody && setting.options?.some((o) => ctx.optionBody!(setting.id, String(o.id)) !== null))
  // A track spans the served range with its ends marked (Composer2 History "1–10 years"), not only the composer's presets.
  const drawn = param.kind === 'num' && TRACK_SETTINGS.has(setting.id) ? { ...param, presets: [...new Set([param.min, ...param.presets, param.max])].sort((x, y) => x - y) } : param
  return <SettingEditor setting={setting} param={drawn} binding={binding} words={words} cards={cards} findings={findings} ctx={ctx} nested={nested} />
}

/**
 * The benchmark ticker (ENG-833): one symbol from the stock search, drawn under "A ticker". With
 * none picked an inline empty PromptPanel asks for one; the quote waits for it.
 */
function SymbolSetting({ setting, symbol, words, findings, viewer }: { setting: CapabilitySetting; symbol: NonNullable<SettingsContext['symbol']>; words: BoardWords | undefined; findings: readonly InlineFinding[]; viewer: Viewer }) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <div className="space-y-3 py-4" data-param={setting.id} data-symbol-setting="">
      {words?.hint ? <p className="text-caption text-content-muted">{words.hint}</p> : null}
      <StockPicker value={symbol.value ? [symbol.value] : []} onChange={(next) => symbol.onChange(next[0] ?? null)} max={1} label={words?.label ?? 'Ticker'} emptyCopy="lab.composer.no-benchmark-symbol" inputRef={input} onAddRequest={() => input.current?.focus()} />
      <InlineFindings findings={findings} viewer={viewer} />
    </div>
  )
}

/** Composer5: on a phone only the chosen cards stay open; the others sit behind "Show N more" (FV-35). */
const PHONE_OPEN_CARDS = 0

function SettingEditor({ setting, param, binding, words, cards, findings, ctx, nested }: { setting: CapabilitySetting; param: NonNullable<ReturnType<typeof paramFromSetting>>; binding: ReturnType<typeof bindingOf>; words: (typeof BOARD_WORDS)[string] | undefined; cards: boolean; findings: readonly InlineFinding[]; ctx: SettingsContext; nested?: ReadonlyMap<string, readonly CapabilitySetting[]> }) {
  const [more, setMore] = useState(false)
  const listId = useId()
  const keys = (setting.options ?? []).map((o) => String(o.id))
  const chosen = valuesFor(setting, ctx).map(String)
  const folded = cards ? phoneFolded(keys.length, PHONE_OPEN_CARDS, keys.flatMap((k, i) => (chosen.includes(k) ? [i] : []))) : new Set<number>()
  return (
    <ParamEditor
      param={param}
      density={param.kind === 'num' ? (TRACK_SETTINGS.has(setting.id) ? 'track' : 'box') : 'box'}
      shortLabel={words?.label}
      shortHint={words?.hint}
      optionLabel={words?.options ? (key) => words.options?.[key] : undefined}
      optionBody={cards ? (key) => ctx.optionBody!(setting.id, key) : undefined}
      optionClass={cards ? (key) => foldClass(folded, keys.indexOf(key), more) : undefined}
      optionsId={cards ? listId : undefined}
      afterOptions={cards ? <PhoneMore folded={folded.size} open={more} onToggle={() => setMore((m) => !m)} controls={listId} /> : undefined}
      // Composer3 benchmark: four tickers a row; "A ticker" holds its symbol in the row under it (ENG-833).
      optionsClass={cards && setting.id === 'bench' ? 'grid-cols-2 xl:grid-cols-4' : undefined}
      picks={SETTING_PICKS[setting.id]}
      values={valuesFor(setting, ctx)}
      several={ctx.several.has(param.id)}
      onChange={(next) => {
        if (binding.kind === 'sentence') ctx.onSentence(binding.field, next)
        else if (binding.kind === 'values') ctx.onValues(binding.param, next)
      }}
      onSeveral={(on) => ctx.onSeveral(param.id, on)}
      optionTag={setting.options ? (key) => tagOf(optionAvailability(setting, key), ctx.viewer) : undefined}
      // ENG-890: a child setting sits with its option while that option is chosen and the child applies.
      optionChild={nested && nested.size > 0 ? (key) => optionChild(nested.get(key) ?? [], ctx) : undefined}
    >
      <InlineFindings findings={findings} viewer={ctx.viewer} />
    </ParamEditor>
  )
}

/** The child settings drawn with a chosen option (ENG-890), each with its own served control; null when none applies. */
function optionChild(settings: readonly CapabilitySetting[], ctx: SettingsContext): React.ReactNode | null {
  const shown = settings.filter((s) => settingApplies(s, ctx.choices))
  if (shown.length === 0) return null
  return (
    <div className="border-l border-[var(--line-strong)] pl-3">
      {shown.map((s) => <SettingRow key={s.id} setting={s} ctx={ctx} />)}
    </div>
  )
}

/**
 * The settings of one step: the common ones, then "Every setting" for the rest. A setting that
 * does not apply to the current choices (served `applies_when`) stays in place, dashed, as
 * "Off for this setup" with its reason (Composer0), unless it belongs to another job or has no
 * name to show (ENG-890). `split`: `open` draws every setting open,
 * `every` puts them all under "Every setting" (Composer6 keeps its rules and positions open).
 */
export function SettingsList({ settings, ctx, phoneOpen = PHONE_OPEN_SETTINGS, split = 'auto', wide, elements, nest = false }: { settings: readonly CapabilitySetting[]; ctx: SettingsContext; phoneOpen?: number; split?: 'auto' | 'open' | 'every'; wide?: ReadonlySet<string>; elements?: Readonly<Record<string, string>>; nest?: boolean }) {
  // `nest`: a child of a sibling's option ("A ticker" holds `benchmark_symbol`) is drawn only inside that option, never as its own row or under Off (ENG-890).
  const childrenOf = new Map(nest ? settings.map((s) => [s.id, childSettings(s, settings)] as const) : [])
  const inside = new Set([...childrenOf.values()].flatMap((m) => [...m.values()].flat().map((c) => c.id)))
  const own = settings.filter((s) => !inside.has(s.id))
  const shown = own.filter((s) => settingApplies(s, ctx.choices))
  // Off for this setup: never a setting of another job, nor one with no name to show (ENG-890).
  const off = own.filter((s) => !settingApplies(s, ctx.choices) && !onlyForOtherJob(s.appliesWhen) && offName(s, ctx) !== null)
  const parts = split === 'open' ? { open: shown, more: [] } : split === 'every' ? { open: [], more: shown } : splitSettings(shown)
  const { open: basic, more: expert } = parts
  const [more, setMore] = useState(false)
  const listId = useId()
  const everyId = useId()
  const offId = useId()
  if (shown.length === 0 && off.length === 0) return null
  // A row compared over several values stays open, so "Change values" can always reach it.
  const folded = phoneFolded(basic.length, phoneOpen, basic.flatMap((s, i) => (valuesFor(s, ctx).length > 1 ? [i] : [])))
  // On a phone one "Show N more" also opens the way to "Every setting", rather than two stacked
  // rows (FV-35 length); N counts every setting it reaches. Kept in view when one of them is compared.
  const foldEvery = folded.size > 0 && expert.length > 0 && !expert.some((s) => valuesFor(s, ctx).length > 1)
  const foldOff = folded.size > 0 && off.length > 0
  const reached = folded.size + (foldEvery ? expert.length : 0) + (foldOff ? off.length : 0)
  const controls = [listId, foldEvery ? everyId : null, foldOff ? offId : null].filter(Boolean).join(' ')
  return (
    <div className="space-y-4">
      {basic.length > 0 ? (
        <div id={listId} className="grid gap-x-8 md:grid-cols-2 [&>*]:border-t [&>*]:border-[var(--line)] [&>*:first-child]:border-t-0 md:[&>*:nth-child(2)]:border-t-0">
          {basic.map((s, index) => {
            const element = elements?.[s.id]
            const rowClass = cn('min-w-0', wide?.has(s.id) && 'md:col-span-2', foldClass(folded, index, more))
            // A row that is a board element (the model cards) is drawn only through its slot (ENG-975).
            return element ? (
              <BoardSlot key={s.id} element={element} placeholder={{ kind: 'block', label: 'Choices', text: 'Each choice as a card, with its tag and reason.' }}>
                {() => (
                  <div className={rowClass} data-setting-row={s.id} data-board-element={element}>
                    <SettingRow setting={s} ctx={ctx} nested={childrenOf.get(s.id)} />
                  </div>
                )}
              </BoardSlot>
            ) : (
              <div key={s.id} className={rowClass} data-setting-row={s.id}>
                <SettingRow setting={s} ctx={ctx} nested={childrenOf.get(s.id)} />
              </div>
            )
          })}
        </div>
      ) : null}
      {/* FV-35 length: on wide screens "Off for this setup" and "Every setting" share one line. */}
      {off.length > 0 || expert.length > 0 || reached > 0 ? (
        <div className={cn('space-y-4', off.length > 0 && expert.length > 0 && 'lg:flex lg:items-start lg:gap-4 lg:space-y-0 lg:[&>details]:min-w-0 lg:[&>details]:flex-1')}>
          {off.length > 0 ? (
            <div id={offId} className={cn('lg:max-w-[55%] lg:shrink-0', foldOff && !more && 'max-md:hidden')}>
              <OffForSetup settings={off} ctx={ctx} />
            </div>
          ) : null}
          <PhoneMore folded={reached} open={more} onToggle={() => setMore((m) => !m)} controls={controls} />
          {expert.length > 0 ? (
            <details id={everyId} className={cn('rounded-md border border-[var(--line)]', foldEvery && !more && 'max-md:hidden')} data-every-setting="">
              <summary className="flex min-h-11 cursor-pointer items-center gap-2 px-4 text-sm font-medium text-content-primary focus-visible:outline-2 focus-visible:outline-[var(--accent)]">
                Every setting <span className="font-mono text-caption text-content-muted">{expert.length}</span>
              </summary>
              <div className="grid gap-x-8 px-4 pb-2 md:grid-cols-2">
                {expert.map((s) => <SettingRow key={s.id} setting={s} ctx={ctx} />)}
              </div>
            </details>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

/** FV-35 length: on a phone the settings that are off sit behind "Show N more", under their heading. */
const PHONE_OPEN_OFF = 0

/** The name an Off row shows: the board's words, else the served label; never the setting's id. */
function offName(setting: CapabilitySetting, ctx: SettingsContext): string | null {
  return ctx.words?.[setting.id]?.label ?? BOARD_WORDS[setting.id]?.label ?? setting.label ?? null
}

/**
 * Composer0 "Off for this setup": settings the current choices leave unused, drawn dashed with
 * the choice that turns them on (from the served `applies_when`) and their own tag. They cannot
 * be picked now and are not in the sentence.
 */
function OffForSetup({ settings, ctx }: { settings: readonly CapabilitySetting[]; ctx: SettingsContext }) {
  const [more, setMore] = useState(false)
  const listId = useId()
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2" data-off-for-setup="">
      <p className="font-mono text-caption text-content-muted">Off for this setup</p>
      <ul id={listId} className="flex flex-wrap gap-2">
        {settings.map((s, index) => {
          const reason = (s.appliesWhen && ctx.labelOf ? offReason(s.appliesWhen, ctx.labelOf) : null) ?? OFF_REASON_FALLBACK
          const tag = tagOf(s.availability, ctx.viewer)
          return (
            <li
              key={s.id}
              className={cn('flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1 rounded-md border border-dashed border-[var(--line-strong)] px-3 py-1.5 text-sm', index >= PHONE_OPEN_OFF && !more && 'max-md:hidden')}
              data-param={s.id}
              data-off-setting=""
            >
              <span className="text-content-muted">
                {offName(s, ctx)}
                <span className="sr-only">: off for this setup.</span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-caption text-content-primary">
                <span aria-hidden="true" className="inline-block h-3 w-3 rounded-full border border-[var(--text-small)] bg-[linear-gradient(135deg,transparent_45%,var(--text-small)_45%,var(--text-small)_55%,transparent_55%)]" />
                {reason}
              </span>
              {/* Its own tag only when it says more than "Available", which would read against "Off". */}
              {s.availability.state === 'available' ? null : <AvailTag tag={tag.tag} reason={tag.reason} />}
            </li>
          )
        })}
      </ul>
      <PhoneMore folded={Math.max(0, settings.length - PHONE_OPEN_OFF)} open={more} onToggle={() => setMore((m) => !m)} controls={listId} />
    </div>
  )
}

/**
 * Composer6 "Positions": what a buy turns into, each served setting once in its board place.
 * A child of an option ("How many to hold" in "The best few") is drawn inside that option (ENG-890).
 */
export function PositionsGroup(props: { settings: readonly CapabilitySetting[]; ctx: SettingsContext }) {
  return <BoardSlot element="composer-rules.positions" placeholder={{ kind: 'block', height: 300, label: 'Positions', text: 'What a buy turns into: direction, size, portfolio and limits.' }}>{() => <PositionsGroupServed {...props} />}</BoardSlot>
}

function PositionsGroupServed({ settings, ctx }: { settings: readonly CapabilitySetting[]; ctx: SettingsContext }) {
  const byId = new Map(settings.map((s) => [s.id, s] as const))
  const childrenOf = new Map(settings.map((s) => [s.id, childSettings(s, settings)] as const))
  const inside = new Set<string>([...childrenOf.values()].flatMap((m) => [...m.values()].flat().map((c) => c.id)))
  const cell = (id: string) => {
    const s = byId.get(id)
    if (!s) return null
    if (!settingApplies(s, ctx.choices)) return <OffForSetup settings={[s]} ctx={ctx} />
    return <SettingRow setting={s} ctx={ctx} nested={childrenOf.get(id)} />
  }
  const slots: readonly (readonly [string, React.ReactNode])[] = POSITION_SETTINGS.filter((id) => !inside.has(id)).map((id) => [id, cell(id)] as const)
  return (
    <section aria-labelledby="composer-positions" className="space-y-1" data-board-element="composer-rules.positions">
      <h3 id="composer-positions" className="text-card-title text-content-primary">Positions</h3>
      <div className="grid gap-x-8 md:grid-cols-2 [&>*]:border-t [&>*]:border-[var(--line)] [&>*:first-child]:border-t-0 md:[&>*:nth-child(2)]:border-t-0">
        {slots.filter(([, node]) => node !== null).map(([id, node]) => (
          <div key={id} className="min-w-0" data-position-slot={id}>{node}</div>
        ))}
      </div>
    </section>
  )
}

/**
 * Composer5's six testing fields, open: the served learning window, test length, gap,
 * feature delay and window kind, and the sealed final year (the hold-out the platform takes, as months).
 */
export function TestingFields(props: { settings: readonly CapabilitySetting[]; ctx: SettingsContext; holdout: number | null; onHoldout: ((months: number | null) => void) | null; holdoutMonths: readonly number[] }) {
  return <BoardSlot element="composer-model.testing-fields" placeholder={{ kind: 'block', label: 'Testing fields', text: 'How much each step learns from and tests on.' }}>{() => <TestingFieldsServed {...props} />}</BoardSlot>
}

function TestingFieldsServed({ settings, ctx, holdout, onHoldout, holdoutMonths }: { settings: readonly CapabilitySetting[]; ctx: SettingsContext; holdout: number | null; onHoldout: ((months: number | null) => void) | null; holdoutMonths: readonly number[] }) {
  return (
    <div className="grid gap-x-8 md:grid-cols-2 xl:grid-cols-3 [&>*]:border-t [&>*]:border-[var(--line)]" data-board-element="composer-model.testing-fields" data-testing-fields="">
      {settings.map((s) => (
        <div key={s.id} className="min-w-0" data-setting-row={s.id}>
          <SettingRow setting={s} ctx={ctx} />
        </div>
      ))}
      <div className="min-w-0 space-y-2 py-3" data-setting-row="holdout">
        <div>
          <h3 className="text-card-title text-content-primary">Months kept apart</h3>
          <p className="text-body-sm text-content-muted">The last months, left out of this test’s results.</p>
        </div>
        <BoardSlot link={{ field: 'holdout' }} placeholder={{ kind: 'cell', subject: 'Months kept apart', height: 36, className: 'w-full max-w-[16rem]' }}>
          {() => onHoldout ? (
            <SegmentedControl
              options={['off', ...holdoutMonths.map(String)]}
              optionDetails={Object.fromEntries([['off', { label: 'Off' }], ...holdoutMonths.map((m) => [String(m), { label: `${m} mo` }])])}
              value={holdout === null ? 'off' : String(holdout)}
              onChange={(next) => onHoldout(next === 'off' ? null : Number(next))}
              ariaLabel="Months kept apart"
              analyticsId="model-lab-sealed-year"
            />
          ) : null}
        </BoardSlot>
      </div>
    </div>
  )
}

/* ---------- step 4: the feature families ---------- */

/** A chosen family is always a button, one that cannot be picked today included: the run would train on it, so it can be taken off. */
export function FamiliesPicker({ capabilities, families, onChange, viewer }: { capabilities: Capabilities; families: readonly string[]; onChange: (next: string[]) => void; viewer: Viewer }) {
  const served = capabilities.features.families
  // At most three family hues on the screen (FV-35): the first three pickable families, in served order.
  const held = screenHues(served.filter((f) => familySelectable(f.id, f.availability)).map((f) => f.id))
  const listed = (f: (typeof served)[number]) => familySelectable(f.id, f.availability) || families.includes(f.id)
  const pickable = served.filter(listed)
  // Composer4: the families that cannot run share one dashed chip per tag ("Value, Growth · Needs data").
  const closed = new Map<string, { tag: Availability; ids: string[] }>()
  for (const family of served) {
    if (listed(family)) continue
    const tag = tagOf(family.availability, viewer)
    const group = closed.get(tag.tag) ?? { tag, ids: [] }
    group.ids.push(family.id)
    closed.set(tag.tag, group)
  }
  return (
    <div className="space-y-3" data-families="">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="mr-1 text-sm font-normal text-content-muted">Add a family</h3>
        <ul className="contents" aria-label="Signal families">
          {pickable.map((family) => {
            const on = families.includes(family.id)
            return (
              <li key={family.id}>
                <button
                  type="button"
                  aria-pressed={on}
                  data-family={family.id}
                  onClick={() => onChange(on ? families.filter((f) => f !== family.id) : [...families, family.id])}
                  className={cn(
                    'flex min-h-10 cursor-pointer items-center gap-2 rounded-md border px-3 text-sm text-content-primary focus-visible:outline-2 focus-visible:outline-[var(--accent)]',
                    on ? 'border-[var(--line-strong)] bg-[var(--surface-soft)]' : 'border-[var(--line)] bg-[var(--surface)]'
                  )}
                >
                  <span aria-hidden="true" className={cn('inline-flex h-3.5 w-3.5 items-center justify-center rounded-sm border', on ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--bg)]' : 'border-[var(--line-strong)]')}>
                    {on ? (
                      <svg viewBox="0 0 10 10" width="10" height="10" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M2 5.2 4.1 7.3 8 2.8" /></svg>
                    ) : null}
                  </span>
                  {/* Colour is a mark (FV-35): the hue only on the family's ring. */}
                  <FamilyMark family={family.id} held={held} />
                  <span className="font-mono text-caption text-content-muted">{family.columns.length}</span>
                </button>
              </li>
            )
          })}
          {[...closed.values()].map(({ tag, ids }) => (
            <li key={tag.tag} className="flex min-h-10 items-center gap-2 rounded-md border border-dashed border-[var(--line)] px-3 text-sm text-content-muted" data-family-closed={ids.join(',')}>
              {ids.join(', ')}
              <AvailTag tag={tag.tag} reason={tag.reason} />
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}


/* ---------- step 2: the stocks ---------- */

export type UniverseState =
  | Readonly<{ phase: 'idle' }>
  | Readonly<{ phase: 'loading' }>
  | Readonly<{ phase: 'failed' }>
  | Readonly<{ phase: 'answered'; resolution: UniverseResolution }>

export function UniversePicker({
  universes,
  kind,
  onKind,
  viewer,
}: {
  universes: readonly CapabilityUniverse[]
  kind: UniverseKind
  onKind: (kind: UniverseKind) => void
  viewer: Viewer
}) {
  const [more, setMore] = useState(false)
  const listId = useId()
  const folded = phoneFolded(universes.length, PHONE_OPEN_UNIVERSES, [universes.findIndex((u) => u.kind === kind)])
  return (
    <div className="space-y-2">
      <ul id={listId} className="grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-4" aria-label="Universe">
        {universes.map((u, index) => {
          const tag = tagOf(u.availability, viewer)
          return (
            <ChoiceTile
              key={u.kind}
              title={UNIVERSE_WORDS[u.kind]}
              sub={u.membership === 'current' ? MEMBERS_TODAY : `Up to ${u.maxAssets} ${u.maxAssets === 1 ? 'ticker' : 'tickers'}`}
              tag={universeSelectable(u) ? tag : { ...tag, selectable: false }}
              chosen={kind === u.kind}
              onPick={() => onKind(u.kind)}
              data={{ 'data-universe': u.kind }}
              className={foldClass(folded, index, more)}
            />
          )
        })}
      </ul>
      <PhoneMore folded={folded.size} open={more} onToggle={() => setMore((m) => !m)} controls={listId} />
    </div>
  )
}

/** A rule universe: its reference (a sector, a country), the resolver's answer, and its named limit. */
export function RuleUniverse({
  universe,
  state,
  updating = false,
  reference,
  onRef,
  onResolve,
  onUseList,
  viewer,
}: {
  universe: CapabilityUniverse
  state: UniverseState
  /** The list is being asked again for a moved period: the one shown is for the period before. */
  updating?: boolean
  reference: string
  onRef: (next: string) => void
  onResolve: () => void
  onUseList: () => void
  viewer: Viewer
}) {
  const inputId = useId()
  const needsRef = universe.kind === 'sector' || universe.kind === 'country'
  // A list made for this test carries the platform's own limit text: it is said once, under the list.
  const kindLimit = kindLimitLine(universe.limit?.text ?? null, state.phase === 'answered' ? state.resolution : null)
  return (
    <div className="space-y-3" data-rule-universe={universe.kind}>
      {needsRef ? (
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            if (reference.trim()) onResolve()
          }}
        >
          <div className="min-w-0 flex-1">
            <label htmlFor={inputId} className="block text-label-sm text-content-primary">{universe.kind === 'sector' ? 'Sector' : 'Country'}</label>
            <input
              id={inputId}
              value={reference}
              onChange={(event) => onRef(event.target.value)}
              placeholder={universe.kind === 'sector' ? 'Technology' : 'US'}
              autoComplete="off"
              className="mt-1 h-11 w-full rounded-md border border-[var(--line)] bg-[var(--surface)] px-3 text-body-sm text-content-primary focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
            />
          </div>
          <button type="submit" disabled={!reference.trim() || state.phase === 'loading'} className={cn(buttonClass({ variant: 'secondary', size: 'md' }), 'disabled:opacity-50')}>Build list</button>
        </form>
      ) : null}
      {kindLimit ? (
        <p className="text-caption text-content-muted" data-universe-limit="">{kindLimit}</p>
      ) : null}
      <RuleAnswer state={state} updating={updating} onResolve={onResolve} onUseList={onUseList} viewer={viewer} />
    </div>
  )
}

function RuleAnswer({ state, updating, onResolve, onUseList, viewer }: { state: UniverseState; updating: boolean; onResolve: () => void; onUseList: () => void; viewer: Viewer }) {
  const [all, setAll] = useState(false)
  if (state.phase === 'idle') return null
  if (state.phase === 'loading') return <p className="text-caption text-content-muted" role="status" aria-busy="true">Building the list…</p>
  if (state.phase === 'failed') {
    return <StatePrompt id="lab.composer.universe.failed" actions={(copy) => <button type="button" onClick={onResolve} className={buttonClass({ size: 'sm' })}>{copy.primary}</button>} />
  }
  const r = state.resolution
  if (r.outcome === 'not_open') {
    return <StatePrompt id="lab.composer.universe.not-open" actions={(copy) => <button type="button" onClick={onUseList} className={buttonClass({ size: 'sm' })}>{copy.primary}</button>} />
  }
  if (r.outcome === 'unavailable') {
    // The resolver's own answer for this platform (BE-5: missing or empty data reads `needs_data`),
    // whatever the payload's tag for the kind said.
    const tag = tagOf(r.availability, viewer)
    return (
      <div className="flex flex-wrap items-center gap-2 text-caption text-content-muted" data-universe-answer="unavailable" data-universe-state={r.availability.state}>
        <AvailTag tag={tag.tag} reason={null} />
        <span className="min-w-0 flex-1">{tag.reason}</span>
        <button type="button" onClick={onUseList} className={buttonClass({ variant: 'secondary', size: 'sm' })}>Use My list</button>
      </div>
    )
  }
  const shown = all ? r.tickers : r.tickers.slice(0, 12)
  return (
    <div className={cn('space-y-2', updating && 'opacity-60')} data-universe-answer="resolved" aria-busy={updating || undefined}>
      {updating ? <p className="text-caption text-content-muted" role="status">Updating the list…</p> : null}
      <p className="font-mono text-label-sm tabular-nums text-content-primary">
        {r.count} {r.count === 1 ? 'stock' : 'stocks'}
        {formatDay(r.asOf) ? <span className="text-content-muted"> · as of {formatDay(r.asOf)}</span> : null}
      </p>
      {limitLine(r) ? <p className="text-caption text-content-primary" data-universe-limit="" data-cap-basis={r.capBasis ?? undefined}>{limitLine(r)}</p> : null}
      <ul className="flex flex-wrap gap-1.5" aria-label="Stocks in this list">
        {shown.map((t) => (
          <li key={t} className="rounded-sm border border-[var(--line)] px-2 py-0.5 font-mono text-caption text-content-primary">{t}</li>
        ))}
        {!all && r.tickers.length > shown.length ? (
          <li>
            <button type="button" onClick={() => setAll(true)} className="min-h-6 rounded-sm px-2 text-caption text-content-primary underline underline-offset-4">+{r.tickers.length - shown.length} more</button>
          </li>
        ) : null}
      </ul>
      {r.dropped.length > 0 ? (
        <p className="text-caption text-content-muted">
          {r.dropped.length} left out · {[...new Set(r.dropped.map((d) => droppedReasonText(d.reason)))].join(' · ')}
        </p>
      ) : null}
    </div>
  )
}

export function ChosenUniverse({ universe, assets, onChange, inputRef, onAddRequest }: { universe: CapabilityUniverse; assets: readonly string[]; onChange: (next: string[]) => void; inputRef: React.Ref<HTMLInputElement>; onAddRequest: () => void }) {
  return <StockPicker value={assets} onChange={onChange} inputRef={inputRef} onAddRequest={onAddRequest} max={universe.maxAssets} phoneOpenChips={PHONE_OPEN_CHIPS} />
}

/** The composer's Stocks step (FV-35 length): one row of chosen chips stays open on a phone. */
const PHONE_OPEN_CHIPS = 3

/* ---------- the run-size meter ---------- */

/** "Run size · 80 of 662 stock-years": stocks times years against the served ceiling, an estimate until the quote measures it. */
export function RunSizeMeter({ size }: { size: RunSize }) {
  const over = size.over
  return (
    <div data-run-size="" data-over={over ? '' : undefined}>
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-label-sm font-medium text-content-primary">Run size</h3>
        <span className="font-mono text-caption tabular-nums text-content-muted">stock-years</span>
      </div>
      <span
        role="img"
        aria-label={`${size.used} of ${size.limit} stock-years${size.estimate ? ', estimated' : ''}${over ? ', too large' : ''}`}
        className="relative mt-2 block h-2 w-full overflow-hidden rounded-full border border-[var(--line)] bg-[var(--surface-soft)]"
      >
        <i className={cn('absolute inset-y-0 left-0 block', over ? 'bg-[var(--text-small)]' : 'bg-[var(--text)]')} style={{ width: `${size.share * 100}%` }} />
      </span>
      <p className="mt-1 flex flex-wrap justify-between gap-x-3 font-mono text-caption tabular-nums text-content-muted">
        <span>
          {size.stocks} × {size.years} {size.years === 1 ? 'yr' : 'yrs'} = <b className="font-medium text-content-primary">{size.used}</b>
        </span>
        <span>
          {size.estimate ? 'about ' : ''}
          {size.limit} a run
        </span>
      </p>
      {over ? <p className="mt-1 text-caption text-content-primary" data-run-size-over="">Too large. Fewer stocks or fewer years.</p> : null}
    </div>
  )
}

export function universeOf(capabilities: Capabilities, kind: UniverseKind): CapabilityUniverse | null {
  return capabilities.universes.find((u) => u.kind === kind) ?? null
}

export { doesOfJob, isChosenKind }
