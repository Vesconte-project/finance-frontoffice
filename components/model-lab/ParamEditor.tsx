'use client'

import { Fragment } from 'react'
import ValueTrack from '@/components/model-lab/ValueTrack'
import SegmentedControl from '@/components/ui/SegmentedControl'
import { cn } from '@/lib/utils'
import type { ParamValue } from '@/lib/model-lab/contract'
import type { Availability } from '@/lib/model-lab/availability'
import AvailTag from '@/components/model-lab/frame/AvailTag'
import { formatValue, trackSpecOf, type ParamDef } from '@/lib/model-lab/params'

const SHORT_UNIT = { '': '', '%': '%', days: 'd', years: 'y', bps: '' } as const

type ParamEditorProps = {
  param: ParamDef
  values: readonly ParamValue[]
  several: boolean
  onChange: (values: ParamValue[]) => void
  onSeveral: (on: boolean) => void
  /** A value as the reader reads it; defaults to the setting's own options and unit (`formatValue`). B4.8's catalogue settings bring their own. */
  format?: (value: ParamValue) => string
  /** The served availability of each option (the composer's capabilities); an option that is not selectable is shown with its tag and cannot be picked. */
  optionTag?: (key: string) => Availability | null
  /** Drawn under the setting: the served constraints that hold for it now. */
  children?: React.ReactNode
  /** The board's short label (Composer6 "Buy at"); the served label stays the accessible description. */
  shortLabel?: string
  /** The board's one-line hint under the label (Composer6 "Enters when at least this sure."). */
  shortHint?: string
  /** The setting's own tag beside its label (Composer0: "Same tag and reason"). */
  tag?: React.ReactNode
  /**
   * Composer boards (FV-35 length): `track` draws a number as a short line with its box beside it
   * (Composer6 "Buy at"), `box` as the box and its range (Composer6 "Smooth over 5 days 1–60").
   * Either keeps "+ Try several" on the same row. `full` (default) is the long line.
   */
  density?: 'full' | 'track' | 'box'
  /** The board's short word for an option (Composer6 "By signal"); the served label stays its title. */
  optionLabel?: (key: string) => string | undefined
  /** Cards instead of tiles (Composer5 model cards): what each option's card shows under its name. */
  optionBody?: (key: string) => React.ReactNode
  /** Cards only: a class for each option's item (a phone fold) and what follows the list ("Show N more"). */
  optionClass?: (key: string) => string | undefined
  optionsId?: string
  afterOptions?: React.ReactNode
  /** Numbers only: the board's quick values as a segmented control beside the box (Composer3 "5 · 10 · 21 · 63"). */
  picks?: readonly number[]
  /** Cards only: items drawn after the options inside the same grid (Composer3 "Any ticker", Being built), and the grid's columns. */
  extraOptions?: React.ReactNode
  optionsClass?: string
  /** A child setting drawn with its option, in a full-width row right under it (ENG-890: "How many to hold" with "The best few"); null when none. Draws the options as tiles. */
  optionChild?: (key: string) => React.ReactNode | null
}

/** A short single choice is a segmented control (AGENTS.md invariant, Composer0 "Type decides the control"). */
export const SEGMENTED_MAX = 4

/** One setting: a value line for numbers, a short list for choices, and an optional "compare several". */
export default function ParamEditor({ param, values, several, onChange, onSeveral, format, optionTag, children, shortLabel, shortHint, tag, density = 'full', optionLabel, optionBody, optionClass, optionsId, afterOptions, picks, extraOptions, optionsClass, optionChild }: ParamEditorProps) {
  const multi = several || values.length > 1

  function setSeveral(on: boolean) {
    onSeveral(on)
    if (!on) onChange(values.slice(0, 1))
  }

  const tight = density !== 'full'
  const sweep = param.sweep ? (
    <button
      type="button"
      aria-pressed={multi}
      onClick={() => setSeveral(!multi)}
      data-try-several=""
      className={cn(
        'cursor-pointer font-mono text-caption text-content-primary underline decoration-dashed decoration-[var(--line-strong)] underline-offset-4 focus-visible:outline-2 focus-visible:outline-[var(--accent)]',
        // Beside a title it keeps the title's line (24 px, the AA target size); alone it is a full 44 px row.
        tight ? 'min-h-6' : 'min-h-11'
      )}
    >
      {multi ? 'One value' : '+ Try several'}
    </button>
  ) : null
  // Drawn tight, "+ Try several" sits beside the title, so the row stays one control high in a narrow column (FV-35).
  const sweepAtTop = tight

  return (
    <div className={cn('space-y-2 border-t border-[var(--line)] first:border-t-0', tight ? 'py-3' : 'py-4')} data-param={param.id} data-param-compared={multi && values.length > 1 ? '' : undefined}>
      <div>
        <div className={cn('flex justify-between gap-2', tight ? 'items-center' : 'items-start')}>
          <h3 className="text-card-title text-content-primary" title={shortLabel && shortLabel !== param.label ? param.label : undefined}>{shortLabel ?? param.label}</h3>
          {tag || (sweepAtTop && sweep) ? (
            <span className="flex shrink-0 items-center gap-2">
              {tag}
              {sweepAtTop ? sweep : null}
            </span>
          ) : null}
        </div>
        <p className="text-body-sm text-content-muted">{shortHint ?? param.hint}</p>
      </div>

      {param.kind === 'num' && picks && picks.length > 0 ? (
        <div className="flex flex-wrap items-start gap-3" data-value-picks="">
          {multi ? (
            /* "Try several" picks more than one value, which a radio group cannot say: each value is a toggle. */
            <div role="group" aria-label={`${shortLabel ?? param.label}: quick values`} className="inline-flex min-h-11 flex-wrap items-center gap-1 rounded-full border border-[var(--line)] p-1" data-value-picks-several="">
              {picks.map((v) => {
                const on = values.map(Number).includes(v)
                return (
                  <button
                    key={v}
                    type="button"
                    aria-pressed={on}
                    onClick={() => {
                      if (!on) onChange([...values, v])
                      else if (values.length > 1) onChange(values.filter((x) => Number(x) !== v))
                    }}
                    className={cn(
                      'min-h-9 min-w-9 cursor-pointer rounded-full px-3 text-sm tabular-nums focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]',
                      on ? 'bg-[var(--text)] text-[var(--bg)]' : 'text-content-muted hover:text-content-primary'
                    )}
                  >
                    {v}
                  </button>
                )
              })}
            </div>
          ) : (
            <SegmentedControl
              options={picks.map(String)}
              value={values.length === 1 ? String(values[0]) : ''}
              onChange={(next) => onChange([Number(next)])}
              ariaLabel={`${shortLabel ?? param.label}: quick values`}
            />
          )}
          <ValueTrack
            label={param.label}
            spec={trackSpecOf(param)}
            values={values.map(Number)}
            onChange={onChange}
            format={(v) => (format ? format(v) : formatValue(param, v))}
            tickLabel={(v) => (format ? format(v) : `${v}${SHORT_UNIT[param.unit]}`)}
            multi={multi}
            unit={param.unit || 'value'}
            help="described"
            density="box"
          />
        </div>
      ) : param.kind === 'num' ? (
        <ValueTrack
          label={param.label}
          spec={trackSpecOf(param)}
          values={values.map(Number)}
          onChange={onChange}
          format={(v) => (format ? format(v) : formatValue(param, v))}
          tickLabel={(v) => (format ? format(v) : `${v}${SHORT_UNIT[param.unit]}`)}
          multi={multi}
          unit={param.unit || 'value'}
          help="described"
          density={density === 'track' ? 'compact' : density === 'box' ? 'box' : 'full'}
        />
      ) : !multi && !optionChild && segmentedOptions(param, optionTag) ? (
        <SegmentedChoice param={param} value={String(values[0] ?? '')} onChange={(key) => onChange([key])} optionTag={optionTag} optionLabel={optionLabel} />
      ) : (
        <ul id={optionsId} className={cn('grid gap-2', optionBody ? (optionsClass ?? 'grid-cols-2 xl:grid-cols-3') : 'grid-cols-2')} aria-label={param.label}>
          {param.options.map(([key, text]) => {
            const selected = values.includes(key)
            const tag = optionTag?.(key) ?? null
            const off = tag !== null && !tag.selectable
            const child = optionChild?.(key) ?? null
            return (
              <Fragment key={key}>
              <li className={optionClass?.(key)}>
                <button
                  type="button"
                  aria-pressed={selected}
                  disabled={off && !selected}
                  data-option={key}
                  onClick={() => {
                    if (off) return
                    if (!multi) onChange([key])
                    else if (!selected) onChange([...values, key])
                    else if (values.length > 1) onChange(values.filter((v) => v !== key))
                  }}
                  title={optionLabel?.(key) && optionLabel(key) !== text ? text : undefined}
                  className={cn(
                    'flex min-h-11 w-full cursor-pointer items-center rounded-md border px-3 py-2 text-left text-sm text-content-primary focus-visible:outline-2 focus-visible:outline-[var(--accent)]',
                    optionBody && 'h-full flex-col items-stretch gap-1 sm:px-4 sm:py-3',
                    selected ? 'border-[var(--accent)] bg-[var(--surface-soft)]' : 'border-[var(--line)] bg-[var(--surface)] hover:border-[var(--line-strong)]',
                    off && 'cursor-not-allowed flex-wrap justify-between gap-x-2 gap-y-1 border-dashed text-content-muted hover:border-[var(--line)]'
                  )}
                >
                  {optionBody ? (
                    <span className="flex items-center gap-2">
                      <span aria-hidden="true" className={cn('inline-block h-3.5 w-3.5 shrink-0 rounded-full border', selected ? 'border-[var(--accent)] bg-[radial-gradient(var(--accent)_45%,transparent_50%)]' : 'border-[var(--line-strong)]')} />
                      <span className="min-w-0 font-medium">{optionLabel?.(key) ?? text}</span>
                    </span>
                  ) : (
                    <span className="min-w-0">{optionLabel?.(key) ?? text}</span>
                  )}
                  {optionBody ? optionBody(key) : null}
                  {/* The served reason written whole beside its tag (a disabled button shows no tip). */}
                  {tag && off && !optionBody ? <AvailTag tag={tag.tag} reason={null} /> : null}
                  {tag && off && !optionBody && tag.reason ? <span className="w-full text-caption text-content-muted">{tag.reason}</span> : null}
                </button>
              </li>
              {child ? <li className="col-span-full" data-option-child={key}>{child}</li> : null}
              </Fragment>
            )
          })}
          {optionBody ? extraOptions : null}
        </ul>
      )}
      {afterOptions}

      {/* Compared numbers show their values as chips on the line itself. */}
      {param.sweep && (!sweepAtTop || (multi && values.length > 1 && param.kind !== 'num')) ? (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          {sweepAtTop ? null : sweep}
          {multi && values.length > 1 ? (
            <span className="flex flex-wrap items-center gap-1.5 font-mono text-caption tabular-nums" data-trying="">
              <span className="text-content-muted">Trying</span>
              {values.map((v) => (
                <span key={String(v)} className="rounded-sm border border-[var(--accent)] px-1.5 py-0.5 text-content-primary">{format ? format(v) : formatValue(param, v)}</span>
              ))}
              <span className="text-[var(--accent)]">×{values.length}</span>
            </span>
          ) : null}
        </div>
      ) : null}
      {children}
    </div>
  )
}

/** The options a segmented control can hold: 2 to 4 selectable ones. Null when the choice needs tiles. */
function segmentedOptions(param: ParamDef, optionTag?: (key: string) => Availability | null): readonly string[] | null {
  if (param.kind !== 'choice') return null
  const open = param.options.filter(([key]) => optionTag?.(key)?.selectable !== false).map(([key]) => key)
  return open.length >= 2 && param.options.length <= SEGMENTED_MAX + 2 && open.length <= SEGMENTED_MAX ? open : null
}

/** A short single choice: the selectable options on the shared segmented control, the others after it, dashed with their tag. */
function SegmentedChoice({ param, value, onChange, optionTag, optionLabel }: { param: ParamDef; value: string; onChange: (key: string) => void; optionTag?: (key: string) => Availability | null; optionLabel?: (key: string) => string | undefined }) {
  if (param.kind !== 'choice') return null
  const open = segmentedOptions(param, optionTag) ?? []
  const closed = param.options.filter(([key]) => !open.includes(key))
  // With the boards' short words (Composer6 "Falling, Rising, Pullback · Not yet"), options shut for the
  // same tag and reason read as one dashed item, whose `data-option` lists their ids.
  const shut: (readonly [string, string])[] = optionLabel
    ? closed.reduce<(readonly [string, string])[]>((groups, [key, text]) => {
        const tag = optionTag?.(key) ?? null
        const at = groups.findIndex(([k]) => {
          const first = optionTag?.(k.split(' ')[0]) ?? null
          return first?.tag === tag?.tag && first?.reason === tag?.reason
        })
        if (at < 0) return [...groups, [key, optionLabel(key) ?? text] as const]
        const [keys, words] = groups[at]
        return groups.map((g, i) => (i === at ? ([`${keys} ${key}`, `${words}, ${optionLabel(key) ?? text}`] as const) : g))
      }, [])
    : closed
  const details = Object.fromEntries(param.options.map(([key, text]) => [key, { label: optionLabel?.(key) ?? text }]))
  return (
    <div className="flex flex-wrap items-center gap-2" data-segmented={param.id}>
      <SegmentedControl options={open} optionDetails={details} value={open.includes(value) ? value : open[0]} onChange={onChange} ariaLabel={param.label} />
      {shut.map(([key, text]) => {
        const tag = optionTag?.(key.split(' ')[0]) ?? null
        const grouped = optionLabel !== undefined
        return (
          <span key={key} className="inline-flex min-h-9 items-center gap-2 rounded-md border border-dashed border-[var(--line)] px-3 text-sm text-content-muted" data-option={key} aria-disabled="true" title={grouped ? closed.filter(([k]) => key.split(' ').includes(k)).map(([, t]) => t).join(', ') : undefined}>
            {text}
            {tag ? <AvailTag tag={tag.tag} reason={tag.reason} /> : null}
          </span>
        )
      })}
    </div>
  )
}
