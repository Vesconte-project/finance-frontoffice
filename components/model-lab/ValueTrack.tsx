'use client'

import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'
import {
  TRACK_MAX_VALUES,
  addTrackValue,
  moveTrackValue,
  removeTrackValue,
  snapTrackValue,
  stepTrackValue,
  trackPosition,
  trackValueAt,
  visibleTickLabels,
  type TrackSpec,
} from '@/lib/model-lab/value-track'

const RAIL_PAD = 22

type ValueTrackProps = {
  label: string
  spec: TrackSpec
  values: readonly number[]
  onChange: (values: number[]) => void
  format: (value: number) => string
  /** A shorter form for the labels under the line. Defaults to `format`. */
  tickLabel?: (value: number) => string
  /** Whether several points can be placed on the line. */
  multi: boolean
  unit: string
  /**
   * How the "click or drag" help shows: written under the line (`visible`, the sentence editor's
   * single line), or only as the line's accessible description (`described`), where a step holds
   * several lines and the same words under each would repeat (FV-35 prose budget).
   */
  help?: 'visible' | 'described'
  /**
   * How much room it takes (FV-35 length, composer boards Composer2..7). `full`: the line, its
   * labels and the exact-value row under it. `compact`: a shorter line with the exact-value box
   * beside it. `box`: the board's "box and range" (Composer6 "5 days 1–60"), with no line: the
   * box holds the value and takes a typed one; compared values sit beside it as chips.
   */
  density?: 'full' | 'compact' | 'box'
  /** Box density, one value: what it comes to in another unit ("about 8 months"), beside the box and following what is typed; null says nothing. */
  about?: (value: number) => string | null
}

/** Where the line's parts sit, by density: the rail's height, the line, the dots, the tick labels and the thumb. */
const GEOMETRY = {
  full: { rail: 'h-[5.5rem]', line: 'top-[22px]', dot: 'top-[17px]', tick: 'top-[38px] h-11', thumb: 'h-11' },
  compact: { rail: 'h-12', line: 'top-[12px]', dot: 'top-[9px]', tick: 'top-[22px] h-6', thumb: 'h-7' },
} as const

function leftOf(spec: TrackSpec, value: number): string {
  return `calc(${RAIL_PAD}px + (100% - ${RAIL_PAD * 2}px) * ${trackPosition(spec, value).toFixed(4)})`
}

/**
 * A line on which each chosen value is a point. Click the line to place a point,
 * drag a point to move it, use the arrow keys on a focused point, or type an exact
 * number. Every action has a keyboard route; the line is never the only way in.
 */
export default function ValueTrack({ label, spec, values, onChange, format, tickLabel, multi, unit, help = 'visible', density = 'full', about }: ValueTrackProps) {
  const railRef = useRef<HTMLDivElement>(null)
  const labelRefs = useRef(new Map<number, HTMLSpanElement>())
  const [railWidth, setRailWidth] = useState<number | null>(null)
  // Preset labels that fit; null until the line is measured, when every label is drawn.
  const [shownTicks, setShownTicks] = useState<ReadonlySet<number> | null>(null)

  useEffect(() => {
    const rail = railRef.current
    if (!rail || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(([entry]) => setRailWidth(Math.round(entry.contentRect.width)))
    observer.observe(rail)
    return () => observer.disconnect()
  }, [])

  // Thin the labels under a narrow line so they never run together; the chosen values and the ends stay.
  const presetKey = spec.presets.join(',')
  const valueKey = values.join(',')
  useLayoutEffect(() => {
    if (railWidth === null) return
    const span = railWidth - RAIL_PAD * 2
    const ticks = spec.presets.map((preset) => ({
      x: RAIL_PAD + span * trackPosition(spec, preset),
      width: labelRefs.current.get(preset)?.offsetWidth ?? 0,
      chosen: values.includes(preset),
    }))
    const shown = visibleTickLabels(ticks)
    setShownTicks(new Set(spec.presets.filter((_, i) => shown.has(i))))
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed on the presets and values themselves
  }, [railWidth, presetKey, valueKey])
  const dragging = useRef<number | null>(null)
  const [typed, setTyped] = useState('')
  /** Box density, one value: what the reader is typing over the value; null shows the value. */
  const [editing, setEditing] = useState<string | null>(null)
  const inputId = useId()
  const helpId = useId()

  function valueFromPointer(clientX: number): number {
    const rail = railRef.current
    if (!rail) return values[0]
    const rect = rail.getBoundingClientRect()
    const span = rect.width - RAIL_PAD * 2
    return trackValueAt(spec, span > 0 ? (clientX - rect.left - RAIL_PAD) / span : 0)
  }

  function place(value: number) {
    onChange(multi ? addTrackValue(spec, values, value) : [snapTrackValue(spec, value)])
  }

  function onRailPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return
    place(valueFromPointer(event.clientX))
  }

  function onThumbPointerDown(event: React.PointerEvent<HTMLDivElement>, value: number) {
    if (event.button !== 0) return
    event.stopPropagation()
    dragging.current = value
    event.currentTarget.setPointerCapture(event.pointerId)
    event.currentTarget.focus()
  }

  function onThumbPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const from = dragging.current
    if (from === null) return
    const to = valueFromPointer(event.clientX)
    if (to === from) return
    dragging.current = to
    onChange(multi ? moveTrackValue(spec, values, from, to) : [to])
  }

  function onThumbPointerUp(event: React.PointerEvent<HTMLDivElement>) {
    dragging.current = null
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
  }

  function onThumbKeyDown(event: React.KeyboardEvent<HTMLDivElement>, value: number) {
    let next: number | null = null
    const coarse = event.shiftKey
    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') next = stepTrackValue(spec, value, 1, coarse)
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') next = stepTrackValue(spec, value, -1, coarse)
    else if (event.key === 'PageUp') next = stepTrackValue(spec, value, 1, true)
    else if (event.key === 'PageDown') next = stepTrackValue(spec, value, -1, true)
    else if (event.key === 'Home') next = spec.min
    else if (event.key === 'End') next = spec.max
    else if ((event.key === 'Delete' || event.key === 'Backspace') && multi && values.length > 1) {
      event.preventDefault()
      onChange(removeTrackValue(spec, values, value))
      return
    }
    if (next === null) return
    event.preventDefault()
    onChange(multi ? moveTrackValue(spec, values, value, next) : [next])
  }

  function submitTyped(event: React.FormEvent) {
    event.preventDefault()
    const parsed = Number(typed)
    if (!typed.trim() || !Number.isFinite(parsed)) return
    place(parsed)
    setTyped('')
  }

  const full = multi && values.length >= TRACK_MAX_VALUES

  function commitEditing() {
    if (editing === null) return
    const parsed = Number(editing)
    if (editing.trim() && Number.isFinite(parsed)) place(parsed)
    setEditing(null)
  }

  const chips = multi && values.length > 1
    ? values.map((value) => (
        <span
          key={`chip-${value}`}
          className="inline-flex h-8 items-center gap-1 rounded-md border border-[var(--line)] bg-[var(--surface)] pl-2 text-label-sm text-content-primary"
        >
          {format(value)}
          <button
            type="button"
            aria-label={`Remove ${format(value)}`}
            onClick={() => onChange(removeTrackValue(spec, values, value))}
            className="flex h-8 w-8 cursor-pointer items-center justify-center text-content-muted hover:text-content-primary focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
          >
            <span aria-hidden="true">×</span>
          </button>
        </span>
      ))
    : null
  const range = (
    <span className="whitespace-nowrap font-mono text-caption tabular-nums text-content-muted" data-track-range="">
      {`${(tickLabel ?? format)(spec.min)}–${(tickLabel ?? format)(spec.max)}`}
    </span>
  )

  if (density === 'box') {
    const one = !multi || values.length <= 1
    const said = one ? about?.(Number(editing ?? values[0])) : null
    return (
      <div className="flex flex-wrap items-center gap-2" data-value-box="">
        {chips}
        <form
          onSubmit={(event) => {
            event.preventDefault()
            if (one) commitEditing()
            else submitTyped(event)
          }}
          className="flex items-center gap-2"
        >
          <label className="inline-flex h-9 items-center gap-1 rounded-md border border-[var(--text)] px-2 text-sm text-content-primary focus-within:outline-2 focus-within:outline-[var(--accent)]">
            <span className="sr-only">{one ? label : `Exact value (${unit})`}</span>
            <input
              type="number"
              inputMode="decimal"
              min={spec.min}
              max={spec.max}
              step={spec.step}
              value={one ? (editing ?? String(values[0] ?? '')) : typed}
              onChange={(event) => (one ? setEditing(event.target.value) : setTyped(event.target.value))}
              onBlur={one ? commitEditing : undefined}
              aria-describedby={said ? helpId : undefined}
              className="w-14 bg-transparent font-mono tabular-nums text-content-primary focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
              data-value-box-input=""
            />
            {unit && unit !== 'value' ? <span aria-hidden="true" className="text-caption text-content-muted">{unit}</span> : null}
          </label>
          {one ? null : (
            <button
              type="submit"
              disabled={full}
              className="h-9 cursor-pointer rounded-md border border-[var(--line)] px-3 text-xs font-medium text-content-primary focus-visible:outline-2 focus-visible:outline-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              Add
            </button>
          )}
        </form>
        {said ? <span id={helpId} className="whitespace-nowrap text-caption text-content-secondary" data-value-about="">{said}</span> : null}
        {range}
        {full ? <span className="w-full text-caption text-content-muted">Up to {TRACK_MAX_VALUES} values.</span> : null}
      </div>
    )
  }

  const geo = GEOMETRY[density]
  const compact = density === 'compact'

  return (
    <div className={compact ? 'space-y-2' : 'space-y-3'}>
      <div className={compact ? 'flex flex-wrap items-start gap-x-3 gap-y-2' : undefined}>
      <div
        ref={railRef}
        role="group"
        aria-label={`${label}, value line`}
        aria-describedby={helpId}
        onPointerDown={full ? undefined : onRailPointerDown}
        className={cn('relative cursor-pointer touch-none select-none', geo.rail, compact && 'min-w-[9rem] flex-1')}
      >
        <div
          aria-hidden="true"
          className={cn('absolute h-1 rounded-sm bg-[var(--line-strong)]', geo.line)}
          style={{ left: RAIL_PAD, right: RAIL_PAD }}
        />
        {spec.presets.map((preset) => {
          const active = values.includes(preset)
          return (
            <span
              key={`dot-${preset}`}
              aria-hidden="true"
              className={cn(
                'absolute block h-3 w-3 -translate-x-1/2 rounded-full border',
                geo.dot,
                active ? 'border-[var(--accent)] bg-[var(--accent)]' : 'border-[var(--line-strong)] bg-[var(--surface)]'
              )}
              style={{ left: leftOf(spec, preset) }}
            />
          )
        })}
        {spec.presets.map((preset) => {
          const active = values.includes(preset)
          return (
            <button
              key={`tick-${preset}`}
              type="button"
              aria-pressed={active}
              aria-label={format(preset)}
              onPointerDown={(event) => event.stopPropagation()}
              onClick={() => place(preset)}
              className={cn('absolute flex w-7 -translate-x-1/2 cursor-pointer items-start justify-center focus-visible:outline-2 focus-visible:outline-[var(--accent)] [@media(pointer:coarse)]:w-11', geo.tick)}
              style={{ left: leftOf(spec, preset) }}
            >
              <span
                aria-hidden="true"
                ref={(node) => {
                  if (node) labelRefs.current.set(preset, node)
                  else labelRefs.current.delete(preset)
                }}
                className={cn('whitespace-nowrap text-caption', active ? 'font-medium text-content-primary' : 'text-content-muted', shownTicks && !shownTicks.has(preset) && 'invisible')}
                data-tick-label={shownTicks && !shownTicks.has(preset) ? 'hidden' : 'shown'}
              >
                {(tickLabel ?? format)(preset)}
              </span>
            </button>
          )
        })}
        {values.map((value, index) => (
          <div
            key={`thumb-${index}`}
            className={cn('pointer-events-none absolute top-0 flex w-11 -translate-x-1/2 items-center justify-center', geo.thumb)}
            style={{ left: leftOf(spec, value) }}
          >
            <div
              role="slider"
              tabIndex={0}
              aria-label={multi && values.length > 1 ? `${label}, point ${index + 1} of ${values.length}` : label}
              aria-valuemin={spec.min}
              aria-valuemax={spec.max}
              aria-valuenow={value}
              aria-valuetext={format(value)}
              onPointerDown={(event) => onThumbPointerDown(event, value)}
              onPointerMove={onThumbPointerMove}
              onPointerUp={onThumbPointerUp}
              onPointerCancel={onThumbPointerUp}
              onKeyDown={(event) => onThumbKeyDown(event, value)}
              className="group pointer-events-auto flex h-7 w-7 cursor-grab touch-none items-center justify-center focus-visible:outline-none active:cursor-grabbing [@media(pointer:coarse)]:h-11 [@media(pointer:coarse)]:w-11"
            >
              <span
                aria-hidden="true"
                className="block h-5 w-5 rounded-full border-2 border-[var(--surface)] bg-[var(--accent)] shadow-[0_0_0_1px_var(--accent)] group-focus-visible:shadow-[0_0_0_3px_var(--surface),0_0_0_5px_var(--accent)]"
              />
            </div>
          </div>
        ))}
      </div>
      {compact ? (
        <>
          <form onSubmit={submitTyped} className="flex items-center gap-2">
            <label htmlFor={inputId} className="sr-only">
              Exact value ({unit})
            </label>
            <input
              id={inputId}
              type="number"
              inputMode="decimal"
              min={spec.min}
              max={spec.max}
              step={spec.step}
              value={typed}
              placeholder={values.length === 1 ? format(values[0]) : undefined}
              onChange={(event) => setTyped(event.target.value)}
              className="h-9 w-20 rounded-md border border-[var(--line)] bg-[var(--surface)] px-2 text-sm text-content-primary placeholder:text-content-primary focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
            />
            <button
              type="submit"
              disabled={full}
              className="h-9 cursor-pointer rounded-md border border-[var(--line)] px-2.5 text-xs font-medium text-content-primary focus-visible:outline-2 focus-visible:outline-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {multi ? 'Add' : 'Set'}
            </button>
          </form>
        </>
      ) : null}
      </div>

      {compact ? (
        chips ? <div className="flex flex-wrap items-center gap-2">{chips}</div> : null
      ) : (
      <div className="flex flex-wrap items-center gap-2">
        {chips}
        <form onSubmit={submitTyped} className="ml-auto flex items-center gap-2">
          <label htmlFor={inputId} className="text-caption text-content-muted">
            Exact value ({unit})
          </label>
          <input
            id={inputId}
            type="number"
            inputMode="decimal"
            min={spec.min}
            max={spec.max}
            step={spec.step}
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            className="h-9 w-20 rounded-md border border-[var(--line)] bg-[var(--surface)] px-2 text-sm text-content-primary focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
          />
          <button
            type="submit"
            disabled={full}
            className="h-9 cursor-pointer rounded-md border border-[var(--text)] px-3 text-xs font-medium text-content-primary focus-visible:outline-2 focus-visible:outline-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {multi ? 'Add' : 'Set'}
          </button>
        </form>
      </div>
      )}
      <p id={helpId} className={help === 'visible' ? 'text-caption text-content-muted' : 'sr-only'} data-track-help={help}>
        {multi ? 'Click to add, drag to move. Arrows move a point; Delete removes it.' : 'Click or drag. Arrows move the point.'}
        {full && help === 'visible' ? ` Up to ${TRACK_MAX_VALUES} values.` : ''}
      </p>
      {full && help === 'described' ? <p className="text-caption text-content-muted">Up to {TRACK_MAX_VALUES} values.</p> : null}
    </div>
  )
}
