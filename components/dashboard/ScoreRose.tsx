import { SCORECARD_AXIS_ORDER, type ScorecardAxisKey } from '@/lib/scorecard-types'
import styles from './Watchlist.module.css'

const CENTER = 50
const OUTER = 46
// The smallest petal a score draws, so a score of 2 is still a petal and not nothing.
const INNER = 7
const MISSING = 24
const SLICE = 360 / SCORECARD_AXIS_ORDER.length
const GAP = 5

function point(radius: number, degrees: number) {
  const angle = ((degrees - 90) * Math.PI) / 180
  return `${(CENTER + Math.cos(angle) * radius).toFixed(2)} ${(CENTER + Math.sin(angle) * radius).toFixed(2)}`
}

function wedge(radius: number, start: number, end: number) {
  return `M ${CENTER} ${CENTER} L ${point(radius, start)} A ${radius} ${radius} 0 0 1 ${point(radius, end)} Z`
}

/**
 * A company's five scores as one shape: five petals clockwise from Value at
 * the top, each as long as its score, inside a ring at 100. The same geometry
 * as the disc on a company page, drawn in ink alone, with no grade. A dimension
 * without a score is an empty dashed petal. The sorted dimension is drawn darker.
 */
export default function ScoreRose({
  scores,
  emphasis,
  size = 48,
}: {
  scores: Readonly<Record<ScorecardAxisKey, number | null>> | null
  emphasis?: ScorecardAxisKey | null
  size?: number
}) {
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className={styles.rose} aria-hidden="true" data-score-rose="">
      <circle cx={CENTER} cy={CENTER} r={OUTER} className={styles.roseRing} />
      <circle cx={CENTER} cy={CENTER} r={OUTER / 2} className={styles.roseHalf} />
      {scores
        ? SCORECARD_AXIS_ORDER.map((key, index) => {
            const start = index * SLICE + GAP / 2
            const end = (index + 1) * SLICE - GAP / 2
            const score = scores[key]
            if (score === null) {
              return <path key={key} d={wedge(MISSING, start + 4, end - 4)} className={styles.roseMissing} data-petal={key} data-missing="" />
            }
            const radius = INNER + ((OUTER - INNER) * score) / 100
            return (
              <path
                key={key}
                d={wedge(radius, start, end)}
                className={styles.petal}
                data-petal={key}
                data-emphasis={emphasis === key ? 'true' : undefined}
                style={{ animationDelay: `${index * 36}ms` }}
              />
            )
          })
        : null}
    </svg>
  )
}
