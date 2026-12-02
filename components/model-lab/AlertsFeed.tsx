import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import type { AlertItem } from '@/lib/model-lab/contract'
import { alertsHref, labHref } from '@/lib/model-lab/ia'
import { ToneMark, toneLabel } from './alerts/marks'

const TONES = ['ok', 'warn', 'bad'] as const

/** The thesis or panel an alert is about. */
export function alertHref(a: AlertItem): string {
  return a.kind === 'panel' ? labHref.panel(a.sourceId) : labHref.thesis(a.sourceId)
}

/**
 * What changed since the reader last looked, as one link into the site inbox,
 * filtered to what is unread. Alerts are listed in one place only, `/alerts` (IA
 * 2.5): the Lab shows how many there are and in which tones, never a second list.
 * Nothing unread draws nothing.
 */
export default function AlertsFeed({ alerts, unread }: { alerts: readonly AlertItem[]; unread: number }) {
  const open = alerts.filter((a) => !a.read)
  const count = Math.max(unread, open.length)
  if (count === 0) return null
  const tones = TONES.map((tone) => ({ tone, n: open.filter((a) => a.tone === tone).length })).filter((t) => t.n > 0)
  return (
    <Link
      href={alertsHref({ unread: true })}
      data-alerts-link=""
      className="group flex items-center justify-between gap-4 rounded-md border border-[var(--line)] bg-[var(--surface)] px-4 py-3 hover:border-[var(--line-strong)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
    >
      <span className="min-w-0 space-y-1.5">
        <span className="block text-card-title text-content-primary">
          <span className="font-mono tabular-nums">{count}</span> unread {count === 1 ? 'alert' : 'alerts'}
        </span>
        {tones.length ? (
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-caption text-content-muted">
            {tones.map(({ tone, n }, i) => (
              <span key={tone} className="inline-flex items-center gap-1.5">
                {i > 0 ? <span aria-hidden="true" className="pr-0.5">·</span> : null}
                <ToneMark tone={tone} size="sm" />
                <span className="font-mono tabular-nums text-content-primary">{n}</span> {toneLabel(tone)}
              </span>
            ))}
          </span>
        ) : null}
      </span>
      <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0 text-content-muted group-hover:text-content-primary" />
    </Link>
  )
}
