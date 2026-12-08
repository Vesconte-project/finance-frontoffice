import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { dayOf, shortDay, type AlertSource, type PulseDay } from '@/lib/model-lab/alerts-view'
import { familyColor } from '@/lib/model-lab/frame'
import { thesisFamily } from '@/lib/model-lab/lab-home'
import Sparkline from '../Sparkline'
import AlertsPulse from './AlertsPulse'
import { NeededMark, SourceIcon } from './marks'
import styles from './alerts.module.css'
import { labHref } from '@/lib/model-lab/ia'
import { percent } from '@/lib/model-lab/runs-view'

/**
 * Where a source's alert settings live: a panel's Schedule and triggers block. A
 * thesis has none yet (the platform serves no schedule), so it gets no link.
 */
export function settingsHref(source: Pick<AlertSource, 'kind' | 'id'>): string | null {
  return source.kind === 'panel' ? labHref.panel(source.id, 'schedule') : null
}

/** The colour a source's marks are drawn in: a thesis's family hue, ink for a panel. */
export function sourceColor(source: Pick<AlertSource, 'kind' | 'thesis'>): string {
  return source.kind === 'thesis' && source.thesis ? familyColor(thesisFamily(source.thesis)) : 'var(--text-small)'
}

/**
 * One thesis or panel, written once on the page: its name whole, its alerts over
 * 30 days on its own lane, and where it stands now. Pressing the name shows only
 * its alerts. A quiet source (the inbox is not served yet, or holds nothing) is a
 * card with the name and its current state only: no count, no lane, no filter.
 *
 * The return line names no benchmark: the summary carries the current sentence's
 * benchmark, not the one the test ran against, and not when the sentence changed.
 */
export default function SourceCard({
  source,
  days,
  active,
  onToggle,
  quiet = false,
  lit = false,
}: {
  source: AlertSource
  days: readonly PulseDay[]
  active: boolean
  onToggle: () => void
  quiet?: boolean
  /** An alert of this source is pointed at below: the row lights. */
  lit?: boolean
}) {
  const { thesis, panel } = source
  const strip = `${source.total} ${source.total === 1 ? 'alert' : 'alerts'} shown from the last 30 days`
  const testedDay = thesis?.testedAt ? dayOf(thesis.testedAt) : null
  const isPanel = source.kind === 'panel'
  const kind = isPanel ? (panel ? `Panel of ${panel.of} models${panel.status === 'paused' ? ' · paused' : ''}` : 'Panel') : 'Thesis'
  const name = (
    <span className={styles.sourceLabel}>
      <span aria-hidden="true" className={styles.sourceMark} data-kind={source.kind}>
        {isPanel ? <SourceIcon kind="panel" /> : null}
      </span>
      <span className="min-w-0">
        <span className={styles.sourceName}>{source.name}</span>
        <span className={styles.sourceKind}>
          {kind}
          {quiet ? null : (
            <>
              <span aria-hidden="true"> · </span>
              <span className="sr-only">, {strip}, </span>
              <span aria-hidden="true">{source.total} {source.total === 1 ? 'alert' : 'alerts'}</span>
              {source.total > 0 ? (
                <>
                  <span aria-hidden="true"> · </span>
                  <span data-unread={source.unread ? '' : undefined}>{source.unread ? `${source.unread} unread` : 'all read'}</span>
                </>
              ) : null}
            </>
          )}
        </span>
      </span>
    </span>
  )
  const stands = panel ? (
    <dl className={styles.facts}>
      <div className={styles.fact}>
        <dt>Agreement needed</dt>
        <dd>
          <NeededMark needed={panel.needed} of={panel.of} />
        </dd>
      </div>
      {quiet ? null : (
        <div className={styles.fact}>
          <dt>Alerts, last 7 days</dt>
          <dd>{source.lastSevenDays}</dd>
        </div>
      )}
      <div className={styles.fact}>
        <dt>Weekly limit</dt>
        <dd>{panel.weeklyCap}</dd>
      </div>
    </dl>
  ) : thesis?.sparkline && thesis.returnAfterCosts !== null && thesis.benchmarkReturn !== null ? (
    <div className={styles.run}>
      <span className={styles.runPlot}>
        <Sparkline thesis={thesis.sparkline.thesis} benchmark={thesis.sparkline.benchmark} width={quiet ? 220 : 96} height={quiet ? 56 : 44} />
      </span>
      <span className="min-w-0">
        <span className={styles.runValue}>
          <b>{percent(thesis.returnAfterCosts)}</b> vs benchmark {percent(thesis.benchmarkReturn)}
        </span>
        <span className={styles.runWhen}>{testedDay ? `Run of ${shortDay(testedDay)}` : 'Last run'}, after costs</span>
      </span>
    </div>
  ) : null
  const settings = settingsHref(source)
  return (
    <div
      className={styles.source}
      data-source={source.key}
      data-kind={source.kind}
      data-active={active ? '' : undefined}
      data-quiet={quiet ? '' : undefined}
      data-lit={lit ? '' : undefined}
      style={{ ['--mark' as string]: sourceColor(source) }}
    >
      {quiet ? (
        <div className={styles.sourceHead}>{name}</div>
      ) : (
        <button type="button" className={styles.sourceToggle} aria-pressed={active} onClick={onToggle}>
          {name}
        </button>
      )}
      {quiet ? null : <AlertsPulse days={days} variant="lane" label={strip} />}
      <div className={styles.stands}>
        {stands}
        {settings ? (
          <Link href={settings} className={styles.settings}>
            Alert settings
            <ArrowRight aria-hidden="true" strokeWidth={1.75} />
          </Link>
        ) : null}
      </div>
    </div>
  )
}
