import Link from 'next/link'
import MissingValue from '@/components/ui/MissingValue'
import { BeingBuiltCell } from '@/components/ui/BeingBuilt'
import type { RunIndexItem } from '@/lib/model-lab/run-index'
import { formatDay } from '@/lib/format-date'
import { pointsCell, pointsText, signTone } from '@/lib/model-lab/results-view'
import { cn } from '@/lib/utils'
import { toneClass } from './marks'

/** A and B as the boards draw them: A in ink, B in the accent. */
export const SIDE_COLOR = { A: 'var(--text)', B: 'var(--accent)' } as const

export function SideBadge({ tag, active = true }: { tag: 'A' | 'B'; active?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn('inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border font-mono text-[12px]', active ? 'border-transparent text-[var(--surface)]' : 'border-[var(--line-strong)] text-content-secondary')}
      style={active ? { background: SIDE_COLOR[tag] } : undefined}
    >
      {tag}
    </span>
  )
}

/**
 * One run of the compare picker: use it as A, use it as B, its day, single or set, and its
 * served points ahead. Drawn the same on the first page (server) and on every further page the
 * reader asks for ("More runs", client): one row, one look.
 */
export function PickRow({ item, aId, bId, hrefA, hrefB }: { item: RunIndexItem; aId: string; bId: string | null; hrefA: string; hrefB: string }) {
  const p = pointsCell(item)
  const isA = item.testId === aId
  const isB = item.testId === bId
  return (
    <li className={cn('flex min-h-10 items-center gap-2 py-1.5 text-body-sm', (isA || isB) && 'border-l-2 pl-2', isB ? 'border-l-[var(--accent)]' : isA ? 'border-l-[var(--text)]' : '')} data-picker-run={item.testId}>
      <Link href={hrefA} aria-label={`Use ${formatDay(item.at) ?? 'this run'} as A`} aria-current={isA ? 'true' : undefined} className="inline-flex h-6 w-6 items-center justify-center"><SideBadge tag="A" active={isA} /></Link>
      <Link href={hrefB} aria-label={`Use ${formatDay(item.at) ?? 'this run'} as B`} aria-current={isB ? 'true' : undefined} className="inline-flex h-6 w-6 items-center justify-center"><SideBadge tag="B" active={isB} /></Link>
      <span className="min-w-0 flex-1 truncate text-content-primary">{formatDay(item.at) ?? item.at.slice(0, 10)}</span>
      <span className="text-caption text-content-secondary">{item.variants > 1 ? `Set of ${item.variants}` : 'Single'}</span>
      <span className={cn('shrink-0 text-right font-mono text-[12px] tabular-nums', toneClass(signTone(p.kind === 'value' ? p.value : null)))} data-picker-points={p.kind}>
        {p.kind === 'being-built' ? <BeingBuiltCell subject="Points ahead" width={56} height={18} /> : p.kind === 'missing' ? <MissingValue variant="mark" reason={p.word} detail={p.detail} subject="Points ahead" /> : pointsText(p.value).replace(' pts', '')}
      </span>
    </li>
  )
}
