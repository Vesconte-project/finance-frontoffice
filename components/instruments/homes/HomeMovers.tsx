'use client'

import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { ChartLegend, type LegendItem } from '@/components/charts/chartKit'
import { domainOf, niceTicks, scaleOf } from '@/lib/instruments/charts-time-geometry'
import { formatAxisValue } from '@/lib/instruments/format'
import { changed, isChanged, orderOf, resetIn, settled, sharedView, UNCHANGED, type HomeChapter, type HomeCosts, type HomeView, type MoverRow } from '@/lib/instruments/home-costs'
import { useChoices } from './HomeChoices'
import styles from './Homes.module.css'

/** The next value: a step away, or for an amount the next whole step. */
export function stepped(row: MoverRow, by: 1 | -1): number {
  const { step, whole } = row, value = row.value ?? 0
  const next = whole ? (by > 0 ? Math.floor(value / step + 1e-6) + 1 : Math.ceil(value / step - 1e-6) - 1) * step : value + by * step
  return settled(row, Number(next.toFixed(6)))
}
/** What a reader wrote as a number: "1,250", "3.5%" and "3,5" are read. Null when it is none. */
export function readNumber(text: string): number | null {
  const plain = text.replace(/[^\d.,−-]/g, '').replace('−', '-'), whole = /^-?\d{1,3}(,\d{3})+(\.\d*)?$/.test(plain) ? plain.replaceAll(',', '') : plain.replace(',', '.')
  return whole === '' || !Number.isFinite(Number(whole)) ? null : Number(whole)
}

/** A figure that the reader writes, or moves by a step with minus and plus or the arrow keys. A yes or no has its two buttons alone. */
export function Stepper({ row, onChange, label = row.label }: { row: MoverRow; /** In the units of the row; null puts back what it began with. */ onChange: (value: number | null) => void; label?: string }) {
  const { value, text, unit, published } = row, [draft, write] = useState<string | null>(null), opened = useRef(false), choice = unit === 'yes_no'
  if (value === null && draft === null) return <div className={styles.stepper}><button type="button" className={styles.add} aria-label={`Add ${label.toLowerCase()}`} data-analytics-id="home_costs_add" onClick={() => { opened.current = true; write('') }}>Add</button></div>
  const move = (by: 1 | -1) => { write(null); onChange(stepped(row, by)) }
  const commit = () => { if (draft === null) return; const read = readNumber(draft), next = read === null ? null : settled(row, read); write(null); if (draft.trim() === '' ? value !== null : next !== null && next !== Number(value?.toFixed(6))) onChange(next) }
  const keys = (event: KeyboardEvent) => {
    if (event.key === 'Enter') { event.preventDefault(); commit() } else if (event.key === 'Escape') write(null)
    else if ((event.key === 'ArrowUp' || event.key === 'ArrowDown') && value !== null) { event.preventDefault(); move(event.key === 'ArrowUp' ? 1 : -1) }
  }
  const button = (by: 1 | -1) => <button type="button" className={styles.step} aria-label={`${by > 0 ? 'More' : 'Less'}: ${label}`} disabled={value === null || (by > 0 ? value >= row.most : value <= row.least)} data-analytics-id="home_costs_step" onClick={() => move(by)}>{by > 0 ? '+' : '−'}</button>
  return (
    <div className={styles.stepper} role="group" aria-label={label}>
      {button(-1)}
      {choice ? <output className={styles.value}>{text}</output> : (
        <input
          className={styles.value} data-published={published || undefined} type="text" inputMode="decimal" autoComplete="off" role="spinbutton" aria-label={label} aria-valuenow={value ?? undefined} aria-valuetext={text ?? undefined} aria-valuemin={row.least} aria-valuemax={row.most}
          ref={(node) => { if (node && opened.current) { opened.current = false; node.focus() } }}
          value={draft ?? text ?? ''} onFocus={(event) => event.target.select()}
          onChange={(event) => write(event.target.value)} onBlur={commit} onKeyDown={keys}
        />
      )}
      {button(1)}
    </div>
  )
}

/** Room at both ends of the scale for the words beside a bar. */
const ENDS = 12
/**
 * The figures that a result rests on, each with where the result goes between a low and a high one, on one scale. The
 * rows of a group begin with the one that moves it most, and keep their places while the reader changes them.
 */
export function Movers({ costs, view, chapter, sides, note }: { costs: HomeCosts; view: HomeView; chapter: HomeChapter; /** What the two sides of zero are, where they are two things. */ sides?: readonly [string, string]; note?: ReactNode }) {
  const pick = ({ moves, movesReturn }: HomeView) => (chapter === 'buying' ? moves : movesReturn)
  const { changes, change } = useChoices(), [order] = useState(() => orderOf(pick(sharedView(costs, UNCHANGED)).groups)), { groups, base, unit, now } = pick(view), differs = isChanged(changes, chapter)
  const results = groups.flatMap(({ rows }) => rows.flatMap(({ ends, unsaid }) => (unsaid ? [] : ends ?? []).flatMap(({ result }) => (result === null ? [] : [result]))))
  const [low, high] = domainOf([0, ...results, ...(base === null ? [] : [base])], 0), x = scaleOf(low, high, ENDS, 100 - ENDS), ticks = results.length ? niceTicks(low, high, 3) : []
  const legend: LegendItem[] = [...(sides ? [{ key: 'more', label: sides[0], look: 'box' as const }, { key: 'less', label: sides[1], look: 'quietBox' as const }] : []), ...(view.rentIs === 'missing' ? [] : [{ key: 'now', label: now, look: 'ink' as const }])]
  const rank = ({ id }: MoverRow) => { const found = order.indexOf(id); return found < 0 ? order.length : found }
  // The button goes as it is pressed: who reads with the keyboard goes on from the first figure, and not from the top of the page.
  const list = useRef<HTMLDivElement>(null), wasReset = useRef(false)
  useEffect(() => {
    if (!wasReset.current) return
    wasReset.current = false
    list.current?.querySelector<HTMLElement>('li button:enabled')?.focus({ preventScroll: true })
  }, [changes])
  return (
    <div ref={list} className={styles.movers}>
      <div className={styles.moversHead}>
        <ChartLegend label="Bars" items={legend} />
        {/* It keeps its place, so that a first change moves nothing. */}
        <button type="button" className={styles.reset} data-off={!differs || undefined} disabled={!differs} data-analytics-id="home_costs_reset" onClick={() => { wasReset.current = true; change(resetIn(changes, chapter)) }}>Reset figures</button>
      </div>
      {groups.map(({ title, rows }, index) => (
        <section key={title} aria-label={title}>
          <div className={styles.groupHead}><h3>{title}</h3>{index ? null : <div className={styles.scale} aria-hidden="true">{ticks.map((tick) => <b key={tick} style={{ left: `${x(tick)}%` }}>{formatAxisValue(tick, unit)}</b>)}</div>}</div>
          <ul>{[...rows].sort((a, b) => rank(a) - rank(b)).map((row) => (
            <li key={row.id} className={styles.mover}>
              <div className={styles.name}><span>{row.label}</span><small>{row.small}</small></div>
              <Stepper row={row} onChange={(value) => change(changed(costs, changes, row.id, value === null ? null : value * row.scale))} />
              <Swing ends={row.ends} unsaid={row.unsaid} place={x} zero={x(0)} base={base === null ? null : x(base)} ticks={ticks.map(x)} sided={Boolean(sides)} />
            </li>
          ))}</ul>
        </section>
      ))}
      {note}
    </div>
  )
}

function Swing({ ends, unsaid, place, zero, base, ticks, sided }: Pick<MoverRow, 'ends' | 'unsaid'> & { place: (result: number) => number; zero: number; base: number | null; ticks: readonly number[]; sided: boolean }) {
  if (unsaid) return <p className={styles.unsaid}>{unsaid}</p>
  const [from, to] = (ends ?? []).flatMap(({ result, text }) => (result === null ? [] : [{ text, x: place(result) }])).sort((a, b) => a.x - b.x)
  const part = (left: number, right: number, quiet?: true) => (right > left ? <i data-quiet={quiet} style={{ left: `${left}%`, width: `${right - left}%` }} /> : null)
  return (
    <div className={styles.swing} data-empty={!ends || undefined} aria-hidden="true">
      {ticks.map((tick) => <u key={tick} data-zero={Math.abs(tick - zero) < 1e-6 || undefined} style={{ left: `${tick}%` }} />)}
      {from && to ? <>{sided ? <>{part(from.x, Math.min(zero, to.x), true)}{part(Math.max(zero, from.x), to.x)}</> : part(from.x, to.x)}<b data-before="" style={{ right: `${100 - from.x}%` }}>{from.text}</b><b style={{ left: `${to.x}%` }}>{to.text}</b></> : null}
      {base === null ? null : <s style={{ left: `${base}%` }} />}
    </div>
  )
}
