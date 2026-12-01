import Link from 'next/link'
import type { AlertSource, PulseDay } from '@/lib/model-lab/alerts-view'
import Sparkline from '../Sparkline'
import { pct } from '../ui'
import AlertsPulse from './AlertsPulse'
import { CountDots, LimitMeter, SourceIcon } from './marks'
import styles from './alerts.module.css'

export function settingsHref(source: Pick<AlertSource, 'kind' | 'id'>): string {
  return source.kind === 'panel' ? `/models/panels/${source.id}?tab=alerts` : `/models/theses/${source.id}?tab=watching`
}

/**
 * One thesis or panel: how often it alerted over 30 days, and where it stands
 * now. Pressing it shows only its alerts.
 */
export default function SourceCard({ source, days, active, onToggle }: { source: AlertSource; days: readonly PulseDay[]; active: boolean; onToggle: () => void }) {
  const { thesis, panel } = source
  const strip = `${source.total} ${source.total === 1 ? 'alert' : 'alerts'} in 30 days`
  return (
    <div className={styles.source} data-active={active ? '' : undefined}>
      <button type="button" className={styles.sourceToggle} aria-pressed={active} onClick={onToggle}>
        <span className="min-w-0">
          <span className={styles.sourceName}>{source.name}</span>
          <span className={styles.sourceKind}>
            <SourceIcon kind={source.kind} />
            {source.kind === 'panel' ? (panel?.status === 'paused' ? 'Panel · paused' : 'Panel') : 'Thesis'}
          </span>
        </span>
        <span className={styles.sourceCount}>
          <span className="sr-only">{strip}, </span>
          <span aria-hidden="true">{source.total}</span>
          {source.total > 0 ? <small data-unread={source.unread ? '' : undefined}>{source.unread ? `${source.unread} unread` : 'all read'}</small> : null}
        </span>
      </button>
      <AlertsPulse days={days} variant="strip" label={strip} />
      {panel || thesis ? (
        <dl className={styles.facts}>
          {panel ? (
            <>
              <div className={styles.fact}>
                <dt>Agreement needed</dt>
                <dd>
                  <CountDots before={null} after={{ count: panel.needed, of: panel.of }} noun="models" label={`${panel.needed} of ${panel.of} models needed`} />
                </dd>
              </div>
              <div className={styles.fact}>
                <dt>Last 7 days</dt>
                <dd>
                  <LimitMeter used={source.lastSevenDays} cap={panel.weeklyCap} />
                  <span aria-hidden="true">{source.lastSevenDays}/{panel.weeklyCap}</span>
                </dd>
              </div>
            </>
          ) : null}
          {thesis ? (
            <>
              <div className={styles.fact}>
                <dt>Checks hold</dt>
                <dd>
                  <CountDots before={null} after={{ count: thesis.checksHolding, of: thesis.checksTotal }} noun="checks hold" />
                </dd>
              </div>
              {thesis.sparkline && thesis.returnAfterCosts !== null && thesis.benchmarkReturn !== null ? (
                <div className={styles.fact}>
                  <dt>After costs</dt>
                  <dd className="flex-col !items-end !gap-1">
                    <Sparkline thesis={thesis.sparkline.thesis} benchmark={thesis.sparkline.benchmark} />
                    <span>{pct(thesis.returnAfterCosts)} vs {pct(thesis.benchmarkReturn)}</span>
                  </dd>
                </div>
              ) : null}
            </>
          ) : null}
        </dl>
      ) : null}
      <Link href={settingsHref(source)} className={styles.settings}>Alert settings</Link>
    </div>
  )
}
