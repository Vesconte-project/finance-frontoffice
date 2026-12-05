import Link from 'next/link'
import { dayOf, shortDay, type AlertSource, type PulseDay } from '@/lib/model-lab/alerts-view'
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

/**
 * One thesis or panel: how often it alerted over 30 days, and where it stands
 * now. Pressing it shows only its alerts. A quiet card (the inbox is not served
 * yet) names the source and its current state only: no count, no strip, no filter.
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
}: {
  source: AlertSource
  days: readonly PulseDay[]
  active: boolean
  onToggle: () => void
  quiet?: boolean
}) {
  const { thesis, panel } = source
  const strip = `${source.total} ${source.total === 1 ? 'alert' : 'alerts'} shown from the last 30 days`
  const testedDay = thesis?.testedAt ? dayOf(thesis.testedAt) : null
  const name = (
    <span className="min-w-0">
      <span className={styles.sourceName}>{source.name}</span>
      <span className={styles.sourceKind}>
        <SourceIcon kind={source.kind} />
        {source.kind === 'panel' ? (panel?.status === 'paused' ? 'Panel · paused' : 'Panel') : 'Thesis'}
      </span>
    </span>
  )
  return (
    <div className={styles.source} data-active={active ? '' : undefined} data-quiet={quiet ? '' : undefined}>
      {quiet ? (
        <div className={styles.sourceHead}>{name}</div>
      ) : (
        <button type="button" className={styles.sourceToggle} aria-pressed={active} onClick={onToggle}>
          {name}
          <span className={styles.sourceCount}>
            <span className="sr-only">{strip}, </span>
            <span aria-hidden="true">{source.total}</span>
            {source.total > 0 ? <small data-unread={source.unread ? '' : undefined}>{source.unread ? `${source.unread} unread` : 'all read'}</small> : null}
          </span>
        </button>
      )}
      {quiet ? null : <AlertsPulse days={days} variant="strip" label={strip} />}
      {panel || thesis ? (
        <dl className={styles.facts}>
          {panel ? (
            <>
              <div className={styles.fact}>
                <dt>Agreement needed</dt>
                <dd>
                  <NeededMark needed={panel.needed} of={panel.of} />
                </dd>
              </div>
              <div className={styles.fact}>
                <dt>Alerts, last 7 days</dt>
                <dd>{source.lastSevenDays}</dd>
              </div>
              <div className={styles.fact}>
                <dt>Weekly limit</dt>
                <dd>{panel.weeklyCap}</dd>
              </div>
            </>
          ) : null}
          {thesis ? (
            <>
              {thesis.sparkline && thesis.returnAfterCosts !== null && thesis.benchmarkReturn !== null ? (
                <div className={styles.fact}>
                  <dt>{testedDay ? `Run of ${shortDay(testedDay)}` : 'Last run'}, after costs</dt>
                  <dd className="flex-col !items-end !gap-1">
                    <Sparkline thesis={thesis.sparkline.thesis} benchmark={thesis.sparkline.benchmark} />
                    <span>{percent(thesis.returnAfterCosts)} vs benchmark {percent(thesis.benchmarkReturn)}</span>
                  </dd>
                </div>
              ) : null}
            </>
          ) : null}
        </dl>
      ) : null}
      {settingsHref(source) ? <Link href={settingsHref(source) ?? ''} className={styles.settings}>Alert settings</Link> : null}
    </div>
  )
}
