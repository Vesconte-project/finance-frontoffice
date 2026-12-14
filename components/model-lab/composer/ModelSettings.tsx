'use client'

import { useId, useState } from 'react'
import SegmentedControl from '@/components/ui/SegmentedControl'
import AvailTag from '@/components/model-lab/frame/AvailTag'
import { capabilityTag, type CapabilitySetting } from '@/lib/model-lab/capabilities'
import type { Plan } from '@/lib/model-lab/contract'
import BoardSlot from './BoardSlot'
import { InlineFindings, PhoneMore } from '@/components/model-lab/composer/Steps'
import { cn } from '@/lib/utils'
import type { ParamValue } from '@/lib/model-lab/contract'
import {
  formatSetting,
  isCustom,
  modelSpec,
  presetSpec,
  settingApplies,
  settingKey,
  settingTrackSpec,
  typedSettingValues,
  valuesInForce,
  type HyperState,
  type Setting,
  type SettingsCatalogue,
} from '@/lib/model-lab/settings'
import { rangeText, searchConflicts, searchRow, typedRange, type SearchCapability, type SearchNarrow, type SearchRow, type SearchState } from '@/lib/model-lab/search'

const CUSTOM = 'custom'
/** No preset: a Test again of a run that sent no `hyper` (the libraries' defaults). */
const NONE = ''
/** Phone (FV-35 length): the first rows stay open, the rest behind "Show N more". */
const PHONE_OPEN_ROWS = 4

type ModelSettingsProps = {
  catalogue: SettingsCatalogue
  state: HyperState
  /** The models the draft runs, in its order. */
  models: readonly ParamValue[]
  onChange: (next: HyperState) => void
  /** Test again, before any change: the run's own settings (`own`) or none (`none`, the libraries' defaults). */
  asRun?: 'own' | 'none' | null
  /** The served `search` setting ("Search settings for me", ENG-828): its tag and reason until the platform serves it available. */
  search?: CapabilitySetting | null
  /** The capabilities' `search` (budgets, searchable settings, default ranges, the conflict reason); null when not served. */
  searchCapability?: SearchCapability | null
  searchState?: SearchState | null
  onSearch?: (next: SearchState) => void
  viewer: Readonly<{ plan: Plan }>
}

/**
 * B4.8 on Composer5: the preset and every hyperparameter of the models the draft runs, open,
 * drawn from the platform's catalogue (`lib/model-lab/settings.ts`); no setting is named here.
 * One compact row per setting: its value, a line with the library default marked, and its range.
 * A changed value turns the preset into "Custom"; picking a preset clears the changes.
 * The presets' served reasons are process notes (dates, tickets) and are not drawn (writer rules).
 * Drawn only through its slot, once the settings route answered (ENG-975).
 */
export default function ModelSettings(props: ModelSettingsProps) {
  return <BoardSlot element="composer-model.settings" placeholder={{ kind: 'block', label: 'Model settings', text: 'The chosen model’s preset and every setting it takes.' }}>{() => <ModelSettingsServed {...props} />}</BoardSlot>
}

function ModelSettingsServed({ catalogue, state, models, onChange, asRun = null, search = null, searchCapability = null, searchState = null, onSearch, viewer }: ModelSettingsProps) {
  const [several, setSeveral] = useState(false)
  const [more, setMore] = useState(false)
  const listId = useId()
  const none = state.preset === NONE
  const custom = isCustom(state)
  const preset = presetSpec(catalogue, state.preset)
  const specs = models.map((m) => modelSpec(catalogue, String(m))).filter((m) => m !== null)
  const options = [...catalogue.presets.map((p) => p.id), ...(custom ? [CUSTOM] : [])]
  const details = Object.fromEntries([...catalogue.presets.map((p) => [p.id, { label: p.label }]), [CUSTOM, { label: 'Custom' }]])

  function setValues(key: string, next: ParamValue[]) {
    onChange({ preset: state.preset, values: { ...state.values, [key]: next } })
  }

  // ENG-836: the switch works only once the platform serves the setting available and the search enabled.
  const searchTag = search ? capabilityTag(search.availability, viewer) : null
  const canSearch = !!(searchCapability?.enabled && searchTag?.selectable && searchState && onSearch)
  const searching = canSearch && !!searchState?.on
  const conflicts = searching ? searchConflicts(searchCapability, state, searchState, models) : []

  /** A typed range narrows the search (and frees a value the reader had fixed); null clears the narrowing. */
  function narrow(key: string, next: SearchNarrow | null) {
    if (!searchState || !onSearch) return
    const space = Object.fromEntries(Object.entries(searchState.space).filter(([k]) => k !== key))
    onSearch({ ...searchState, space: next ? { ...space, [key]: next } : space })
    if (state.values[key]) onChange({ preset: state.preset, values: Object.fromEntries(Object.entries(state.values).filter(([k]) => k !== key)) })
  }

  return (
    <div className="space-y-4 border-t border-[var(--line)] pt-4" data-model-settings="" data-board-element="composer-model.settings">
      {specs.map((spec, specIndex) => {
        const rows = spec.settings
        return (
          <section key={spec.id} aria-labelledby={`${listId}-${spec.id}`} className="space-y-3" data-model-advanced={spec.id}>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <h3 id={`${listId}-${spec.id}`} className="text-card-title text-content-primary">{spec.label}</h3>
              {specIndex === 0 && options.length > 1 ? (
                <SegmentedControl
                  options={options}
                  optionDetails={details}
                  value={none ? NONE : custom ? CUSTOM : state.preset}
                  onChange={(next) => {
                    // "Custom" is where changes land, not something to pick.
                    if (next !== CUSTOM) onChange({ preset: next, values: {} })
                  }}
                  ariaLabel="Preset"
                  analyticsId="model-lab-preset"
                />
              ) : null}
              {specIndex === 0 && catalogue.maxValues > 1 ? (
                <button
                  type="button"
                  aria-pressed={several}
                  onClick={() => setSeveral((on) => !on)}
                  disabled={none}
                  className="min-h-6 cursor-pointer font-mono text-caption text-content-primary underline decoration-dashed decoration-[var(--line-strong)] underline-offset-4 focus-visible:outline-2 focus-visible:outline-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-60"
                  data-try-several=""
                >
                  {several ? 'One value each' : '+ Try several'}
                </button>
              ) : null}
              {specIndex === 0 ? (
                <span className="flex flex-wrap items-center gap-2 sm:ml-auto" data-model-search="">
                  {canSearch && searchCapability && searchState && onSearch ? (
                    <SearchSwitch capability={searchCapability} state={searchState} onChange={onSearch} />
                  ) : (
                    <>
                      <span className="font-mono text-caption text-content-muted">Search settings for me</span>
                      <BoardSlot link={{ setting: 'search' }} placeholder={{ kind: 'cell', subject: 'Search settings for me', width: 110 }}>
                        {() => (search ? <SearchTag search={search} viewer={viewer} /> : null)}
                      </BoardSlot>
                    </>
                  )}
                </span>
              ) : null}
            </div>
            {specIndex === 0 && conflicts.length > 0 && searchCapability ? (
              <div data-search-conflict="">
                <InlineFindings findings={[{ setting: 'search', effect: 'block', reasonCode: 'invalid', message: searchCapability.conflict, availability: null }]} viewer={viewer} />
              </div>
            ) : null}
            {specIndex === 0 && asRun === 'none' ? (
              <p className="text-body-sm text-content-muted" data-model-as-run="none">As this run: no preset, the libraries&rsquo; defaults. Pick a preset to change them.</p>
            ) : specIndex === 0 && asRun === 'own' ? (
              <p className="text-body-sm text-content-muted" data-model-as-run="own">As this run: {preset?.label ?? state.preset}{custom ? ', with its own changes' : ''}.</p>
            ) : specIndex === 0 && custom && preset ? (
              <p className="text-caption text-content-muted">From {preset.label}.</p>
            ) : null}
            <ul id={`${listId}-${spec.id}-rows`} className="grid gap-x-8 md:grid-cols-2" aria-label={`${spec.label} settings`}>
              {rows.map((setting, index) => {
                const key = settingKey(spec.id, setting.id)
                const applies = settingApplies(catalogue, state, spec.id, setting)
                const row: SearchRow = searching && searchCapability && searchState ? searchRow(searchCapability, state, searchState, spec.id, setting) : { mode: 'none' }
                return (
                  <li key={key} className={cn('min-w-0 border-t border-[var(--line)] first:border-t-0 md:[&:nth-child(2)]:border-t-0', index >= PHONE_OPEN_ROWS && !more && 'max-md:hidden')} data-hyper-row={key}>
                    <HyperRow
                      catalogue={catalogue}
                      model={spec.id}
                      setting={setting}
                      values={valuesInForce(catalogue, state, spec.id, setting)}
                      several={several}
                      off={!applies}
                      readOnly={none}
                      onChange={(next) => setValues(key, next)}
                      search={row}
                      onNarrow={(next) => narrow(key, next)}
                    />
                  </li>
                )
              })}
            </ul>
            {rows.length > PHONE_OPEN_ROWS ? <PhoneMore folded={rows.length - PHONE_OPEN_ROWS} open={more} onToggle={() => setMore((m) => !m)} controls={`${listId}-${spec.id}-rows`} /> : null}
          </section>
        )
      })}
      <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-caption text-content-muted" data-hyper-legend="">
        <span className="flex items-center gap-1.5"><span aria-hidden="true" className="inline-block h-2.5 w-2.5 rounded-full border-2 border-[var(--accent)]" />Your value</span>
        <span className="flex items-center gap-1.5"><span aria-hidden="true" className="inline-block h-3 w-px bg-[var(--line-strong)]" />Library default</span>
        {searching ? <span className="flex items-center gap-1.5"><span aria-hidden="true" className="inline-block h-1.5 w-4 rounded-full bg-[var(--accent)] opacity-40" />Searched range</span> : null}
        <span>Each can try several</span>
      </p>
    </div>
  )
}

/** One catalogue setting on one line: name, value box, its line (library default marked) and range. */
function HyperRow({ catalogue, model, setting, values, several, off, readOnly, onChange, search = { mode: 'none' }, onNarrow }: { catalogue: SettingsCatalogue; model: string; setting: Setting; values: readonly ParamValue[]; several: boolean; off: boolean; readOnly: boolean; onChange: (next: ParamValue[]) => void; search?: SearchRow; onNarrow?: (next: SearchNarrow | null) => void }) {
  const name = <span className="min-w-0 text-sm leading-tight text-content-primary" title={setting.hint ?? undefined}>{setting.label}</span>
  if (off) {
    return (
      <div className="grid min-h-9 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-1 text-content-muted" data-off-setting={setting.id}>
        {name}
        <span className="rounded border border-dashed border-[var(--line-strong)] px-2 font-mono text-caption">Off for this setup</span>
      </div>
    )
  }
  if (setting.kind === 'choice' && search.mode === 'options') {
    const picked = search.options
    return (
      <div className="grid min-h-9 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-1" data-search-row="options">
        {name}
        <span className="flex flex-wrap gap-1">
          {setting.options.map((o) => {
            const on = picked.includes(o.id)
            return (
              <button
                key={o.id}
                type="button"
                aria-pressed={on}
                disabled={readOnly || (on && picked.length === 1)}
                onClick={() => {
                  const next = on ? picked.filter((id) => id !== o.id) : setting.options.map((x) => x.id).filter((id) => id === o.id || picked.includes(id))
                  onNarrow?.(next.length === setting.options.length ? null : { options: next })
                }}
                className={cn('min-h-8 rounded border px-2 text-caption text-content-primary', on ? 'border-[var(--accent)]' : 'border-[var(--line)]')}
              >
                {o.label}
              </button>
            )
          })}
        </span>
      </div>
    )
  }
  if (setting.kind === 'choice') {
    const keys = setting.options.map((o) => String(o.id))
    return (
      <div className="grid min-h-9 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-1">
        {name}
        {several ? (
          <span className="flex flex-wrap gap-1">
            {setting.options.map((o) => {
              const on = values.map(String).includes(String(o.id))
              return (
                <button
                  key={String(o.id)}
                  type="button"
                  aria-pressed={on}
                  disabled={readOnly}
                  onClick={() => onChange(on ? (values.length > 1 ? values.filter((v) => String(v) !== String(o.id)) : [...values]) : [...values, o.id])}
                  className={cn('min-h-8 rounded border px-2 text-caption text-content-primary', on ? 'border-[var(--accent)]' : 'border-[var(--line)]')}
                >
                  {o.label}
                </button>
              )
            })}
          </span>
        ) : readOnly ? (
          <span className="font-mono text-sm text-content-primary">{formatSetting(setting, values[0])}</span>
        ) : (
          <SegmentedControl options={keys} optionDetails={Object.fromEntries(setting.options.map((o) => [String(o.id), { label: o.label }]))} value={String(values[0])} onChange={(next) => onChange([next])} ariaLabel={setting.label} />
        )}
      </div>
    )
  }
  const track = settingTrackSpec(catalogue, model, setting)
  return <NumberRow name={name} setting={setting} track={track} values={values.map(Number)} several={several} maxValues={catalogue.maxValues} readOnly={readOnly} onChange={onChange} search={search} onNarrow={onNarrow} />
}

function NumberRow({ name, setting, track, values, several, maxValues, readOnly, onChange, search, onNarrow }: { name: React.ReactNode; setting: Setting; track: ReturnType<typeof settingTrackSpec>; values: readonly number[]; several: boolean; maxValues: number; readOnly: boolean; onChange: (next: ParamValue[]) => void; search: SearchRow; onNarrow?: (next: SearchNarrow | null) => void }) {
  const [draft, setDraft] = useState<string | null>(null)
  const log = track.scale === 'log' && track.min > 0
  const toPos = (v: number) => {
    const span = log ? Math.log(track.max / track.min) : track.max - track.min
    if (span <= 0) return 0
    return Math.min(1, Math.max(0, (log ? Math.log(v / track.min) : v - track.min) / span))
  }
  const fromPos = (p: number) => {
    const raw = log ? track.min * Math.pow(track.max / track.min, p) : track.min + p * (track.max - track.min)
    const step = track.step > 0 ? track.step : 1
    const snapped = Math.round(raw / step) * step
    return Number(Math.min(track.max, Math.max(track.min, snapped)).toFixed(6))
  }
  const libraryDefault = Number(setting.default)
  // ENG-836: while the search is on, a searched setting shows its range; a range typed into any searchable row narrows it.
  const range = search.mode === 'range' ? search : null
  const searchable = search.mode !== 'none'
  const shown = draft ?? (range ? rangeText(range) : values.join(', '))

  // Only a real edit commits: tabbing through a box (or a read-only one) must not mark the settings as changed,
  // or Test again would send a `hyper` block the run never had.
  function commit(text: string) {
    const edited = draft !== null
    setDraft(null)
    if (readOnly || !edited) return
    const ranged = searchable ? typedRange(text, setting) : null
    if (ranged) {
      if (!range || ranged.min !== range.min || ranged.max !== range.max) onNarrow?.(ranged)
      return
    }
    const next = typedSettingValues(text, setting, track, several ? maxValues : 1)
    // A searched row fixes nothing yet: even the preset's own value fixes it.
    if (next === null || (!range && next.length === values.length && next.every((v, i) => v === values[i]))) return
    onChange(next)
  }

  return (
    <div className="grid min-h-9 grid-cols-[minmax(0,1fr)_4.5rem] items-center gap-x-3 py-1 sm:grid-cols-[minmax(7rem,1fr)_4.5rem_minmax(6rem,1.2fr)_4.5rem]" data-search-row={search.mode === 'none' ? undefined : search.mode}>
      {name}
      <input
        type="text"
        inputMode={searchable ? 'text' : 'decimal'}
        aria-label={`${setting.label}${range ? ', searched range' : several ? ', values separated by commas' : ''}`}
        readOnly={readOnly}
        value={shown}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={(e) => commit(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') commit((e.target as HTMLInputElement).value)
          if (e.key === 'Escape') setDraft(null)
        }}
        className="h-8 w-full rounded border border-[var(--line)] bg-transparent px-2 text-right font-mono text-sm tabular-nums text-content-primary read-only:border-transparent focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
        data-hyper-value=""
      />
      <span className="relative hidden h-8 sm:block">
        <span aria-hidden="true" className="absolute inset-x-0 top-1/2 h-px bg-[var(--line-strong)]" />
        <span aria-hidden="true" className="absolute top-1/2 h-3 w-px -translate-y-1/2 bg-content-muted" style={{ left: `${toPos(libraryDefault) * 100}%` }} data-library-default="" />
        {range ? (
          <span aria-hidden="true" className="absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-[var(--accent)] opacity-40" style={{ left: `${toPos(range.min) * 100}%`, width: `${Math.max(0.01, toPos(range.max) - toPos(range.min)) * 100}%` }} data-search-range="" />
        ) : values.map((v) => (
          <span key={v} aria-hidden="true" className="absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[var(--accent)] bg-[var(--surface)]" style={{ left: `${toPos(v) * 100}%` }} />
        ))}
        {/* The line is also a slider for pointer use; the box beside it is the exact, keyboard route. */}
        {!readOnly && !several && !range ? (
          <input
            type="range"
            min={0}
            max={1000}
            value={Math.round(toPos(values[0] ?? libraryDefault) * 1000)}
            onChange={(e) => onChange([fromPos(Number(e.target.value) / 1000)])}
            tabIndex={-1}
            aria-hidden="true"
            className="absolute inset-0 h-8 w-full cursor-pointer opacity-0"
          />
        ) : null}
      </span>
      <span className="hidden font-mono text-caption tabular-nums text-content-muted sm:block">{`${track.min}–${track.max}`}</span>
    </div>
  )
}

/**
 * "Search settings for me" on: the switch and the configurations each window tries (the served
 * budgets, the served default first picked). Drawn only once the platform serves it available.
 */
function SearchSwitch({ capability, state, onChange }: { capability: SearchCapability; state: SearchState; onChange: (next: SearchState) => void }) {
  // A Test again budget the platform no longer serves stays shown, so the quote's finding explains it.
  const budgets = (capability.budgets.includes(state.budget) ? capability.budgets : [...capability.budgets, state.budget]).map(String)
  return (
    <>
      <label className="flex min-h-6 cursor-pointer items-center gap-2 font-mono text-caption text-content-primary">
        <input
          type="checkbox"
          role="switch"
          checked={state.on}
          onChange={(e) => onChange({ ...state, on: e.target.checked })}
          className="h-4 w-4 accent-[var(--accent)]"
          data-search-switch=""
        />
        Search settings for me
      </label>
      {state.on ? (
        <span className="flex items-center gap-2" data-search-budget="">
          <SegmentedControl
            options={budgets}
            optionDetails={Object.fromEntries(budgets.map((b) => [b, { label: b }]))}
            value={String(state.budget)}
            onChange={(next) => onChange({ ...state, budget: Number(next) })}
            ariaLabel="Settings tried per window"
            analyticsId="model-lab-search-budget"
          />
          <span className="text-caption text-content-muted">per window</span>
        </span>
      ) : null}
    </>
  )
}

/** "Search settings for me": the served tag and its served reason, while the platform does not serve it available. */
function SearchTag({ search, viewer }: { search: CapabilitySetting; viewer: Readonly<{ plan: Plan }> }) {
  const tag = capabilityTag(search.availability, viewer)
  return <AvailTag tag={tag.tag} reason={tag.reason} />
}
