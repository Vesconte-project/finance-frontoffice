import type { CSSProperties } from 'react'
import type { TraitStrip } from '@/lib/instruments/charts-funds'
import styles from './TraitStrips.module.css'

/**
 * What a group is like, one strip for each trait: every company of the market spread from one
 * end to the other, a tick at the middle one, and where this fund stands. A second fund
 * can stand beside it, hollow.
 *
 * Narrow: the trait's name and figures above its strip.
 *
 * Usage: `<TraitStrips ariaLabel="What it holds" strips={traits} own={fund} other={second} middle="Middle company" />`
 */
export default function TraitStrips({ strips, own, other, ariaLabel, middleLabel }: {
  strips: readonly TraitStrip[]
  own: { key: string; name: string }
  other?: { key: string; name: string } | null
  ariaLabel: string
  /** Names the tick: "Middle company". */
  middleLabel: string
}) {
  return (
    <div className={styles.root}>
      <ul className={styles.legend} aria-label="Marks">
        <li><i data-mark="own" aria-hidden="true" />{own.name}</li>
        {other ? <li><i data-mark="other" aria-hidden="true" />{other.name}</li> : null}
        <li><i data-mark="middle" aria-hidden="true" />{middleLabel}</li>
      </ul>
      <dl className={styles.list} aria-label={ariaLabel}>
        {strips.map((strip) => {
          const most = Math.max(...strip.spread), place = strip.places[own.key], beside = other ? strip.places[other.key] : undefined
          return (
            <div key={strip.key} className={styles.row}>
              <dt>{strip.label}</dt>
              <dd className={styles.figures}>
                <span data-mark="own"><span className="sr-only">{own.name} </span>{place.text}</span>
                {other && beside ? <span data-mark="other"><span className="sr-only">{other.name} </span>{beside.text}</span> : null}
                <span data-mark="middle"><span className="sr-only">{middleLabel} </span>{strip.middleText}</span>
              </dd>
              <dd className={styles.strip} aria-hidden="true">
                <span className={styles.spread}>{strip.spread.map((share, index) => <i key={index} style={{ height: `${(share / most) * 100}%` }} />)}</span>
                <i className={styles.middle} style={{ left: `${strip.middle * 100}%` } as CSSProperties} />
                {beside ? <i className={styles.dot} data-mark="other" style={{ left: `${beside.at * 100}%` }} /> : null}
                <i className={styles.dot} data-mark="own" style={{ left: `${place.at * 100}%` }} />
                <span className={styles.ends}><span>{strip.ends[0]}</span><span>{strip.ends[1]}</span></span>
              </dd>
            </div>
          )
        })}
      </dl>
    </div>
  )
}
