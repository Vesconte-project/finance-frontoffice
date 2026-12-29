import type { Version } from '@/lib/model-lab/contract'
import { formatDay } from '@/lib/format-date'
import { cn } from '@/lib/utils'
import { Section } from '../ui'
import { PhoneLine } from '../PhoneFold'

/** The thesis's versions, oldest first, the current one marked. Phone: they open from one line that names the current one (FV-35 length). */
export default function VersionsBlock({ versions }: { versions: readonly Version[] }) {
  return (
    <PhoneLine label="Versions" summary={currentVersion(versions)} data="versions">
      <Section title="Versions" aside={`${versions.length}`}>
        <ol className="relative space-y-4 border-l border-[var(--line)] pl-5">
          {versions.map((v) => (
            <li key={v.id} className="relative">
              <span aria-hidden="true" className={cn('absolute -left-[25px] top-1.5 block h-2 w-2 rounded-full', v.current ? 'bg-[var(--text)]' : 'border border-[var(--text-muted)] bg-[var(--surface)]')} />
              <p className="flex flex-wrap items-baseline gap-x-2 text-caption text-content-muted">
                <span className="font-mono text-body-sm font-medium text-content-primary">{v.label}</span>
                <time dateTime={v.at} className="font-mono">{formatDay(v.at) ?? ''}</time>
                {v.current ? <span className="rounded-sm border border-[var(--line-strong)] px-1 text-content-primary">Current</span> : null}
              </p>
              <p className="text-body-sm text-content-muted">{v.summary}</p>
            </li>
          ))}
        </ol>
      </Section>
    </PhoneLine>
  )
}

/** The one-line summary of the versions: how many, and the current one's label. */
function currentVersion(versions: readonly Version[]): string {
  const current = versions.find((v) => v.current)
  return current ? `${versions.length} · ${current.label} current` : `${versions.length}`
}
