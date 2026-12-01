import type { PulseDay } from '@/lib/model-lab/alerts-view'
import { shortDay } from '@/lib/model-lab/alerts-view'
import { cn } from '@/lib/utils'
import styles from './alerts.module.css'

const STACK = 6

/**
 * Alerts per day over the window, oldest on the left and today on the right.
 * One square per alert, stacked, in its tone; read alerts are drawn quieter than
 * unread ones. The strip variant is the same drawing at the height of a line,
 * for one source.
 */
export default function AlertsPulse({ days, variant = 'full', label, className }: { days: readonly PulseDay[]; variant?: 'full' | 'strip'; label: string; className?: string }) {
  const last = days.length - 1
  return (
    <div className={cn(styles.pulse, className)} data-variant={variant}>
      <div role="img" aria-label={label} className={styles.pulseGrid} style={{ ['--days' as never]: days.length }}>
        {days.map((d, i) => {
          const shown = d.marks.slice(-STACK)
          return (
            <span key={d.day} className={styles.pulseDay} data-week={(last - i) % 7 === 0 ? '' : undefined} data-today={i === last ? '' : undefined}>
              {shown.map((m) => <i key={m.id} data-tone={m.tone} data-read={m.read ? '' : undefined} />)}
              {d.marks.length > STACK ? <b aria-hidden="true">+{d.marks.length - STACK}</b> : null}
            </span>
          )
        })}
      </div>
      {variant === 'full' && days.length > 0 ? (
        <div aria-hidden="true" className={styles.pulseAxis}>
          <span>{shortDay(days[0].day)}</span>
          <span>{shortDay(days[Math.floor(last / 2)].day)}</span>
          <span>Today</span>
        </div>
      ) : null}
    </div>
  )
}
