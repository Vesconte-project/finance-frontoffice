import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import type { AlertItem } from '@/lib/model-lab/contract'
import { formatDay } from '@/lib/format-date'
import { shortWhy } from '@/lib/model-lab/alerts-view'
import { CountDots, SourceIcon, ToneMark, toneLabel } from './alerts/marks'

export function alertHref(a: AlertItem): string {
  return a.kind === 'panel' ? `/models/panels/${a.sourceId}` : `/models/theses/${a.sourceId}${a.title.startsWith('Checks that hold') ? '?tab=watching' : ''}`
}

const SHOWN = 4
const TONES = ['ok', 'warn', 'bad'] as const
const PHONE = 1

/**
 * What changed since the reader last looked: the newest unread alerts, in the
 * inbox's own marks (tone in ink shapes, counts as dots before and after), each
 * opening its thesis or panel; the header names the whole unread count and opens the
 * inbox. Nothing unread draws nothing (the Lab navigation shows no count then).
 */
export default function AlertsFeed({ alerts, unread }: { alerts: readonly AlertItem[]; unread: number }) {
  const top = alerts.filter((a) => !a.read).slice(0, SHOWN)
  if (!top.length) return null
  // The inbox's legend, for the tones this feed shows, in the contract's words.
  const tones = TONES.filter((tone) => top.some((a) => a.tone === tone))
  return (
    <section aria-labelledby="since-heading" className="rounded-md border border-[var(--line)] bg-[var(--surface)]">
      <div className="flex items-baseline justify-between gap-3 border-b border-[var(--line)] px-4 py-3">
        <h2 id="since-heading" className="text-card-title text-content-primary">Since you last looked</h2>
        <Link href="/models/alerts" className="inline-flex min-h-6 items-center text-label-sm text-[var(--color-accent)] underline underline-offset-2">
          {unread > 0 ? `${unread} unread` : 'All alerts'}
        </Link>
      </div>
      <p aria-hidden="true" className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-[var(--line)] px-4 py-2 text-caption text-content-muted" data-tone-legend="">
        {tones.map((tone, i) => (
          <span key={tone} className="inline-flex items-center gap-1.5">
            {i > 0 ? <span className="pr-0.5">·</span> : null}
            <ToneMark tone={tone} size="sm" />
            {toneLabel(tone)}
          </span>
        ))}
      </p>
      <ul className="divide-y divide-[var(--line)]">
        {top.map((a, i) => {
          const day = formatDay(a.at)
          return (
            // On a narrow screen the feed sits above the list: the newest alert, the rest one tap away.
            <li key={a.id} className={i >= PHONE ? 'max-lg:hidden' : undefined}>
              <Link href={alertHref(a)} className="group grid grid-cols-[22px_minmax(0,1fr)_auto] gap-x-3 px-4 py-3 hover:bg-[var(--surface-soft)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--accent)]">
                <ToneMark tone={a.tone} />
                <span className="min-w-0 space-y-1">
                  <span className="block text-body-sm font-medium leading-snug text-content-primary">
                    <span className="sr-only">{toneLabel(a.tone)}: </span>
                    {a.title}
                  </span>
                  <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-caption text-content-muted">
                    <span className="inline-flex min-w-0 items-center gap-1.5">
                      <SourceIcon kind={a.kind} />
                      <span className="sr-only">{a.kind === 'panel' ? 'Panel' : 'Thesis'} </span>
                      <span className="truncate">{a.source}</span>
                    </span>
                    {a.after ? <CountDots before={a.before} after={a.after} noun={a.kind === 'panel' ? 'models agree' : 'checks hold'} /> : null}
                  </span>
                  {/* With no counts to draw, the why line is the alert's one fact. */}
                  {!a.after && a.why ? <span className="block text-caption text-content-secondary">{shortWhy(a.why).text}</span> : null}
                </span>
                <span className="flex flex-col items-end justify-between gap-1 text-caption text-content-muted">
                  {day ? <time dateTime={a.at} className="font-mono tabular-nums">{day}</time> : null}
                  <ArrowRight aria-hidden="true" className="h-3.5 w-3.5 text-content-muted group-hover:text-content-primary" />
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
