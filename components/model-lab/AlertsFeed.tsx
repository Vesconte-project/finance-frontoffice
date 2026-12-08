import Link from 'next/link'
import { Bell } from 'lucide-react'
import type { AlertItem } from '@/lib/model-lab/contract'
import { alertsHref, labHref } from '@/lib/model-lab/ia'
import { ToneMark, toneLabel } from './alerts/marks'
import HeadTip from './home/HeadTip'

const TONES = ['ok', 'warn', 'bad'] as const

/** The thesis or panel an alert is about. */
export function alertHref(a: AlertItem): string {
  return a.kind === 'panel' ? labHref.panel(a.sourceId) : labHref.thesis(a.sourceId)
}

/**
 * What changed since the reader last looked, as one mark at the head of the Lab home: a
 * bell with the unread count, a link into the site inbox filtered to what is unread. The
 * tones open on hover or focus. Alerts are listed in one place only, `/alerts` (IA 2.5):
 * the Lab shows how many there are and in which tones, never a second list. Nothing
 * unread draws nothing.
 */
export default function AlertsFeed({ alerts, unread }: { alerts: readonly AlertItem[]; unread: number }) {
  const open = alerts.filter((a) => !a.read)
  const count = Math.max(unread, open.length)
  if (count === 0) return null
  const tones = TONES.map((tone) => ({ tone, n: open.filter((a) => a.tone === tone).length })).filter((t) => t.n > 0)
  const words = `${count} unread ${count === 1 ? 'alert' : 'alerts'}`
  return (
    <HeadTip
      tip={
        <>
          <span className="font-medium">{words}</span>
          {tones.length ? (
            <span className="flex items-center gap-x-2 text-content-secondary">
              {tones.map(({ tone, n }) => (
                <span key={tone} className="inline-flex items-center gap-1">
                  <ToneMark tone={tone} size="sm" />
                  <span className="font-mono tabular-nums text-content-primary">{n}</span> {toneLabel(tone)}
                </span>
              ))}
            </span>
          ) : null}
        </>
      }
    >
        <Link
          href={alertsHref({ unread: true })}
          data-alerts-link=""
         
          className="relative inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--line)] bg-[var(--surface)] text-content-primary hover:border-[var(--line-strong)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
        >
          <Bell aria-hidden="true" className="h-[18px] w-[18px]" strokeWidth={1.5} />
          <span className="sr-only">{words}</span>
          <span aria-hidden="true" className="absolute -right-1 -top-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--text)] px-1 font-mono text-[12px] font-medium leading-none tabular-nums text-[var(--bg)]" data-alerts-count={count}>{count > 99 ? '99+' : count}</span>
        </Link>
    </HeadTip>
  )
}
