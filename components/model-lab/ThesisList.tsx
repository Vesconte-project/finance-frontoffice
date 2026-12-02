'use client'

import Link from 'next/link'
import { useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { Eye, FlaskConical, PencilLine, type LucideIcon } from 'lucide-react'
import MissingValue from '@/components/ui/MissingValue'
import PromptPanel from '@/components/ui/PromptPanel'
import SegmentedControl from '@/components/ui/SegmentedControl'
import { buttonClass } from '@/components/ui/Button'
import type { ThesisStatus, ThesisSummary } from '@/lib/model-lab/contract'
import { formatDay } from '@/lib/format-date'
import { MISSING_REASON } from '@/lib/missing-value'
import { stateCopy } from '@/lib/state-copy'
import { cn } from '@/lib/utils'
import Sparkline from './Sparkline'
import { CountDots } from './alerts/marks'
import { pct } from './ui'

type Sort = 'newest' | 'checks' | 'return'
const SORTS: readonly Sort[] = ['newest', 'checks', 'return']
const SORT_LABELS = { newest: { label: 'Newest', title: 'Most recently tested first' }, checks: { label: 'Checks', title: 'Most checks holding first' }, return: { label: 'Return', title: 'Highest return after costs first' } } as const

export const STATUS: Readonly<Record<ThesisStatus, { label: string; plural: string; Icon: LucideIcon }>> = {
  watching: { label: 'Watching', plural: 'Watching', Icon: Eye },
  tested: { label: 'Tested', plural: 'Tested', Icon: FlaskConical },
  draft: { label: 'Draft', plural: 'Drafts', Icon: PencilLine },
}
const STATUS_ORDER: readonly ThesisStatus[] = ['watching', 'tested', 'draft']
/** Squares drawn per column before the rest is written as a count. */
const STACK = 8
const STOCKS_SHOWN = 6

const tested = (t: ThesisSummary) => t.status !== 'draft'
const time = (iso: string | null) => (iso ? Date.parse(iso) || 0 : 0)

function sortTheses(list: readonly ThesisSummary[], sort: Sort): ThesisSummary[] {
  const copy = [...list]
  if (sort === 'newest') return copy.sort((a, b) => time(b.testedAt) - time(a.testedAt))
  if (sort === 'checks') return copy.sort((a, b) => Number(tested(b)) - Number(tested(a)) || b.checksHolding / (b.checksTotal || 1) - a.checksHolding / (a.checksTotal || 1))
  return copy.sort((a, b) => (b.returnAfterCosts ?? -Infinity) - (a.returnAfterCosts ?? -Infinity))
}

/** A signed return in the gain or loss ink, with its sign. */
function Return({ value }: { value: number }) {
  return <span className={cn('font-mono tabular-nums', value > 0 ? 'text-[var(--up-ink,var(--up))]' : value < 0 ? 'text-[var(--down)]' : 'text-content-primary')}>{pct(value)}</span>
}

/** One thesis: what it says and on which stocks, how its checks hold, its path and its return after costs. */
export function ThesisRow({ thesis: t, href, example = false, className }: { thesis: ThesisSummary; href?: string; example?: boolean; className?: string }) {
  const status = STATUS[t.status]
  const day = formatDay(t.testedAt)
  const shown = t.assets.slice(0, STOCKS_SHOWN)
  const more = t.assets.length - shown.length
  const body = (
    <>
      <div className="min-w-0 space-y-1.5">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-caption text-content-muted">
          <span className="inline-flex items-center gap-1.5 text-content-secondary">
            <status.Icon aria-hidden="true" strokeWidth={1.75} className="h-3.5 w-3.5" />
            {status.label}
          </span>
          {tested(t) && !example ? (
            <>
              {t.status === 'tested' ? null : <span>· tested</span>}
              {day ? (
                <time dateTime={t.testedAt ?? undefined} className="font-mono tabular-nums">{day}</time>
              ) : (
                <MissingValue variant="label" reason={MISSING_REASON.notKnown} subject="Tested" />
              )}
            </>
          ) : null}
        </p>
        <p className="line-clamp-2 text-[15px] leading-snug text-content-primary" title={t.statement}>{t.statement}</p>
        {t.assets.length ? (
          <p className="flex flex-wrap gap-1" aria-label={`Stocks: ${t.assets.join(', ')}`}>
            {shown.map((a) => <span key={a} aria-hidden="true" className="rounded-[3px] border border-[var(--line)] px-1.5 py-px font-mono text-[11px] text-content-secondary">{a}</span>)}
            {more > 0 ? <span aria-hidden="true" className="px-1 py-px font-mono text-[11px] text-content-muted">+{more}</span> : null}
          </p>
        ) : null}
      </div>
      {tested(t) ? (
        <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-4 md:contents">
          <div className="md:justify-self-start">
            <CountDots before={null} after={{ count: t.checksHolding, of: t.checksTotal }} noun="checks hold" />
          </div>
          <div className="min-w-0 md:justify-self-center">
            {t.sparkline ? (
              <Sparkline thesis={t.sparkline.thesis} benchmark={t.sparkline.benchmark} width={128} height={34} label="Path after costs against the benchmark" className="max-w-full" />
            ) : (
              <MissingValue variant="label" reason={MISSING_REASON.notCalculated} subject="Path" />
            )}
          </div>
          <div className="text-right md:justify-self-end">
            {t.returnAfterCosts !== null ? (
              <>
                <span className="sr-only">After costs </span>
                <span className="block text-[15px] leading-tight" data-return=""><Return value={t.returnAfterCosts} /></span>
                <span className="block text-caption text-content-muted">
                  vs{' '}
                  {t.benchmarkReturn !== null ? <span className="font-mono tabular-nums">{pct(t.benchmarkReturn)}</span> : <MissingValue variant="label" reason={MISSING_REASON.notCalculated} subject="Benchmark" />}
                </span>
              </>
            ) : (
              <MissingValue variant="label" reason={MISSING_REASON.notCalculated} subject="Return after costs" />
            )}
          </div>
        </div>
      ) : (
        <div className="md:col-span-3 md:justify-self-start">
          <MissingValue variant="label" reason="Not tested" subject="Checks and returns" />
        </div>
      )}
    </>
  )
  const frame = cn(
    'grid gap-x-5 gap-y-3 rounded-md border bg-[var(--surface)] px-4 py-3.5 md:grid-cols-[minmax(0,1fr)_6.5rem_8rem_6.5rem] md:items-center',
    example ? 'border-dashed border-[var(--line-strong)]' : 'border-[var(--line)]',
    className
  )
  if (!href) return <div className={frame}>{body}</div>
  return (
    <Link href={href} className={cn(frame, 'hover:border-[var(--line-strong)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]')}>
      {body}
    </Link>
  )
}

/** The column heads over the rows on wide screens, with the path's key. */
export function RowHeads() {
  return (
    <div aria-hidden="true" className="hidden gap-x-5 px-4 text-caption text-content-muted md:grid md:grid-cols-[minmax(0,1fr)_6.5rem_8rem_6.5rem]">
      <span>Thesis</span>
      <span>Checks hold</span>
      <span className="justify-self-center">Path vs benchmark</span>
      <span className="justify-self-end">After costs</span>
    </div>
  )
}

/** The path's key, once above the rows. */
export function PathKey({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-3 text-caption text-content-muted', className)}>
      <span className="inline-flex items-center gap-1.5">
        <svg width="18" height="6" aria-hidden="true"><line x1="0" x2="18" y1="3" y2="3" stroke="var(--text)" strokeWidth="2" /></svg>
        Thesis
      </span>
      <span className="inline-flex items-center gap-1.5">
        <svg width="18" height="6" aria-hidden="true"><line x1="0" x2="18" y1="3" y2="3" stroke="var(--line-strong)" strokeWidth="1.5" strokeDasharray="3 2" /></svg>
        Benchmark
      </span>
    </span>
  )
}

/**
 * Every tested thesis's return after costs as a dot on one axis, with its
 * benchmark's return as a tick: where the theses sit against zero and against the
 * benchmark, from the values each summary serves. Nothing is computed between them.
 */
function ReturnsStrip({ theses, active }: { theses: readonly ThesisSummary[]; active: string | null }) {
  const done = theses.filter(tested)
  const drawn = done.filter((t) => t.returnAfterCosts !== null).sort((a, b) => (a.returnAfterCosts ?? 0) - (b.returnAfterCosts ?? 0))
  const figures = [...new Set(drawn.map((t) => t.benchmarkReturn).filter((v): v is number => v !== null))]
  if (!drawn.length) return null
  // The benchmark tick is drawn only when every thesis shares one benchmark figure: the
  // summary names neither the period nor the benchmark, so several figures cannot be
  // paired with their dots. The dots still sit against 0%; each row keeps its own.
  const marks = figures.length === 1 ? figures : []
  const values = [...drawn.map((t) => t.returnAfterCosts as number), ...marks, 0]
  const lo = Math.min(...values)
  const hi = Math.max(...values)
  const pad = (hi - lo || 0.01) * 0.06
  const min = lo - pad
  const span = hi + pad - min
  const at = (v: number) => ((v - min) / span) * 100
  // Dots closer than 3% of the axis stack upwards, so twelve theses stay countable.
  const rows: number[] = []
  const placed: { x: number; row: number }[] = []
  for (const t of drawn) {
    const x = at(t.returnAfterCosts as number)
    let row = 0
    while (placed.some((p) => p.row === row && Math.abs(p.x - x) < 3)) row++
    placed.push({ x, row })
    rows.push(row)
  }
  const label = `After costs: ${drawn.map((t) => pct(t.returnAfterCosts as number)).join(', ')}${marks.length ? `; benchmark ${marks.map((m) => pct(m)).join(', ')}` : ''}`
  return (
    <div className="min-w-0">
      <p className="flex flex-wrap items-baseline justify-between gap-x-3 text-caption text-content-muted">
        <span>After costs, each tested thesis</span>
        {drawn.length < done.length ? <span className="font-mono tabular-nums">{drawn.length} of {done.length} drawn</span> : null}
      </p>
      <div role="img" aria-label={label} className="relative mt-2 h-[4.25rem]">
        <span className="absolute inset-x-0 bottom-5 h-px bg-[var(--line-strong)] forced-colors:bg-[CanvasText]" />
        <span className="absolute bottom-3.5 h-3 w-px bg-[var(--text-muted)]" style={{ left: `${at(0)}%` }} />
        {marks.map((m) => (
          <span key={m} className="absolute bottom-5 h-9 w-[2px] -translate-x-1/2 rounded-full bg-[var(--text-muted)] opacity-70 forced-colors:bg-[CanvasText]" style={{ left: `${at(m)}%` }} />
        ))}
        {placed.map((p, i) => (
          <i key={drawn[i].id} data-thesis-dot={drawn[i].id} className={cn('absolute block h-[9px] w-[9px] -translate-x-1/2 rounded-full ring-2 forced-colors:bg-[CanvasText]', active === drawn[i].id ? 'z-10 scale-150 bg-[var(--accent)] ring-[var(--surface)]' : 'bg-[var(--text)] ring-[var(--surface)]')} style={{ left: `${p.x}%`, bottom: `${23 + p.row * 11}px` }} />
        ))}
        <span aria-hidden="true" className="absolute bottom-0 -translate-x-1/2 font-mono text-[11px] text-content-muted" style={{ left: `${at(0)}%` }}>0%</span>
        {lo < 0 && at(0) > 18 ? <span aria-hidden="true" className="absolute bottom-0 left-0 font-mono text-[11px] text-content-muted">{pct(lo)}</span> : null}
        {hi > 0 && at(0) < 82 ? <span aria-hidden="true" className="absolute right-0 bottom-0 font-mono text-[11px] text-content-muted">{pct(hi)}</span> : null}
      </div>
      <p aria-hidden="true" className="mt-1.5 flex items-center gap-4 text-caption text-content-muted">
        <span className="inline-flex items-center gap-1.5"><i className="block h-[9px] w-[9px] rounded-full bg-[var(--text)]" />Thesis</span>
        {marks.length ? <span className="inline-flex items-center gap-1.5"><i className="block h-3 w-[2px] rounded-full bg-[var(--text-muted)]" />Benchmark</span> : figures.length > 1 ? <span>Benchmark on each row</span> : null}
      </p>
    </div>
  )
}

/**
 * Every thesis by how many of its checks hold: one square per tested thesis, in a
 * column per count. A column is also a filter. Drafts are not drawn: they hold no
 * check yet.
 */
function ChecksStrip({ theses, active, onToggle }: { theses: readonly ThesisSummary[]; active: number | null; onToggle: (count: number) => void }) {
  const done = theses.filter(tested)
  const total = Math.max(5, ...done.map((t) => t.checksTotal))
  const columns = Array.from({ length: total + 1 }, (_, count) => done.filter((t) => t.checksHolding === count).length)
  // At least four squares high, so a short list still reads as a chart.
  const tallest = Math.min(STACK, Math.max(4, ...columns))
  return (
    <div className="min-w-0 shrink-0">
      <p id="checks-strip" className="text-caption text-content-muted">Checks hold <span className="font-mono">0–{total}</span></p>
      <div role="group" aria-labelledby="checks-strip" className="mt-2 flex items-end gap-1 sm:gap-1.5">
        {columns.map((n, count) => {
          const pressed = active === count
          const shown = Math.min(n, STACK)
          return (
            <button
              key={count}
              type="button"
              aria-pressed={pressed}
              aria-label={`${count} of ${total} checks hold: ${n} ${n === 1 ? 'thesis' : 'theses'}`}
              disabled={n === 0 && !pressed}
              onClick={() => onToggle(count)}
              className={cn(
                'flex w-6 cursor-pointer flex-col items-center gap-1 rounded-[4px] border px-0.5 pt-1.5 pb-1 sm:w-8 focus-visible:outline-2 focus-visible:outline-[var(--accent)] disabled:cursor-default',
                pressed ? 'border-[var(--accent)]' : 'border-transparent hover:border-[var(--line-strong)]',
                active !== null && !pressed && 'opacity-45'
              )}
            >
              <span aria-hidden="true" className="flex flex-col-reverse items-center gap-[3px]" style={{ height: `${tallest * 13}px` }}>
                {Array.from({ length: shown }, (_, i) => <i key={i} className="block h-[10px] w-[10px] rounded-[1.5px] bg-[var(--text)] forced-colors:bg-[CanvasText]" />)}
                {shown === 0 ? <i className="block h-px w-3 bg-[var(--line-strong)]" /> : null}
              </span>
              {n > STACK ? <span aria-hidden="true" className="font-mono text-[10px] leading-none text-content-muted">+{n - STACK}</span> : null}
              <span aria-hidden="true" className="border-t border-[var(--line-strong)] pt-1 font-mono text-[11px] leading-none tabular-nums text-content-secondary">{count}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

type Props = {
  theses: readonly ThesisSummary[]
  /** What changed since the reader last looked: the alerts feed, or its failed state. */
  aside?: ReactNode
}

export default function ThesisList({ theses, aside }: Props) {
  const [q, setQ] = useState('')
  const [checks, setChecks] = useState<number | null>(null)
  const [status, setStatus] = useState<ThesisStatus | null>(null)
  const [sort, setSort] = useState<Sort>('newest')
  // The row under the pointer or focus lights its dot on the after-costs strip.
  const [hovered, setHovered] = useState<string | null>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const listId = useId()

  const counts = useMemo(() => Object.fromEntries(STATUS_ORDER.map((s) => [s, theses.filter((t) => t.status === s).length])) as Record<ThesisStatus, number>, [theses])
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase()
    const kept = theses.filter((t) =>
      (status === null || t.status === status) &&
      (checks === null || (tested(t) && t.checksHolding === checks)) &&
      (!needle || `${t.statement} ${t.assets.join(' ')}`.toLowerCase().includes(needle))
    )
    return sortTheses(kept, sort)
  }, [theses, q, checks, status, sort])
  const filtered = q.trim() !== '' || checks !== null || status !== null

  function clear() {
    setQ('')
    setChecks(null)
    setStatus(null)
    searchRef.current?.focus()
  }

  const none = stateCopy('lab.home.filtered')

  return (
    <div className="space-y-6">
      <section aria-label="All your theses" className="flex flex-wrap items-end gap-x-4 gap-y-5 rounded-md border border-[var(--line)] bg-[var(--surface)] p-4 sm:gap-x-10 sm:p-5 lg:grid lg:grid-cols-[auto_minmax(0,1fr)_auto]">
        <ChecksStrip theses={theses} active={checks} onToggle={(n) => setChecks((c) => (c === n ? null : n))} />
        <div className="shrink-0 lg:order-3">
          <p id="status-group" className="text-caption text-content-muted">Status</p>
          <div role="group" aria-labelledby="status-group" className="mt-2 flex flex-col gap-1">
            {STATUS_ORDER.map((s) => {
              const { plural, Icon } = STATUS[s]
              const pressed = status === s
              return (
                <button
                  key={s}
                  type="button"
                  aria-pressed={pressed}
                  disabled={counts[s] === 0 && !pressed}
                  onClick={() => setStatus((c) => (c === s ? null : s))}
                  className={cn(
                    'inline-flex min-h-8 cursor-pointer items-center gap-2 rounded-md border px-2 text-label-sm sm:px-2.5 focus-visible:outline-2 focus-visible:outline-[var(--accent)] disabled:cursor-default disabled:opacity-60',
                    pressed ? 'border-[var(--accent)] text-content-primary' : 'border-[var(--line)] text-content-secondary hover:text-content-primary'
                  )}
                >
                  <Icon aria-hidden="true" strokeWidth={1.75} className="h-3.5 w-3.5" />
                  <span>{plural}</span>
                  <span className="ml-auto pl-2 font-mono tabular-nums text-content-primary sm:pl-3">{counts[s]}</span>
                </button>
              )
            })}
          </div>
        </div>
        <div className="min-w-0 basis-full lg:order-2">
          <ReturnsStrip theses={theses} active={hovered} />
        </div>
      </section>

      <div className={cn('grid gap-x-8 gap-y-6', aside && 'lg:grid-cols-[minmax(0,1fr)_19rem]')}>
        {aside ? <div className="lg:order-2">{aside}</div> : null}
        <section aria-labelledby="theses-heading" className="min-w-0 space-y-3 lg:order-1">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <div className="flex items-baseline gap-3">
              <h2 id="theses-heading" className="sr-only">Theses</h2>
              <span className="text-caption tabular-nums text-content-muted" aria-live="polite">{shown.length} of {theses.length} theses</span>
            </div>
            <SegmentedControl options={SORTS} optionDetails={SORT_LABELS} value={sort} onChange={setSort} ariaLabel="Sort theses" />
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <label className="sr-only" htmlFor="thesis-search">Search theses</label>
            <input
              ref={searchRef}
              id="thesis-search"
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search by idea or stock"
              aria-controls={listId}
              className="h-10 w-full max-w-[18rem] rounded-md border border-[var(--line)] bg-[var(--surface)] px-3 text-sm text-content-primary focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
            />
            {filtered ? (
              <button type="button" onClick={clear} className={buttonClass({ variant: 'ghost', size: 'sm' })}>Clear filters</button>
            ) : null}
            <PathKey className="ml-auto" />
          </div>
          {shown.length === 0 ? (
            <PromptPanel
              surface={none.surface}
              status={none.status}
              statusLabel={none.statusLabel}
              title={none.title}
              actions={<button type="button" onClick={clear} className={buttonClass({ variant: 'primary', size: 'sm' })}>{none.primary}</button>}
            />
          ) : (
            <>
              <RowHeads />
              <ul id={listId} className="space-y-2">
                {shown.map((t) => (
                  <li key={t.id} onMouseEnter={() => setHovered(t.id)} onMouseLeave={() => setHovered(null)} onFocus={() => setHovered(t.id)} onBlur={() => setHovered(null)}>
                    <ThesisRow thesis={t} href={`/models/theses/${t.id}`} />
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>
    </div>
  )
}
