import { SCORECARD_AXIS_LABELS, SCORECARD_AXIS_ORDER, type ScorecardAxisKey } from '@/lib/scorecard-types'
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
 * without a score is an empty dashed petal. The sorted dimension is drawn darker;
 * the dimension under the reader's pointer is lit.
 */
export default function ScoreRose({
  scores,
  emphasis,
  lit,
  size = 48,
}: {
  scores: Readonly<Record<ScorecardAxisKey, number | null>> | null
  emphasis?: ScorecardAxisKey | null
  lit?: ScorecardAxisKey | null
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
              return (
                <path
                  key={key}
                  d={wedge(MISSING, start + 4, end - 4)}
                  className={styles.roseMissing}
                  data-petal={key}
                  data-missing=""
                  data-lit={lit === key ? 'true' : undefined}
                />
              )
            }
            const radius = INNER + ((OUTER - INNER) * score) / 100
            return (
              <path
                key={key}
                d={wedge(radius, start, end)}
                className={styles.petal}
                data-petal={key}
                data-emphasis={emphasis === key ? 'true' : undefined}
                data-lit={lit === key ? 'true' : undefined}
                style={{ animationDelay: `${index * 36}ms` }}
              />
            )
          })
        : null}
    </svg>
  )
}

// Initials sit outside the ring; the view box leaves them room, and their size
// in it keeps them at 11 px or more when the key is drawn at 48 px.
const KEY_LABEL = 62
const KEY_VIEW = '-24 -24 148 148'

/**
 * The key to every rose: five equal petals, each with its dimension's initial
 * where its petal sits. The dimension under the pointer, or the sorted one, is
 * lit, matching the column. Hidden from assistive technology: the column
 * header names the five dimensions in words.
 */
export function RoseKey({ lit, emphasis, size = 56 }: { lit: ScorecardAxisKey | null; emphasis: ScorecardAxisKey | null; size?: number }) {
  return (
    <svg viewBox={KEY_VIEW} width={size} height={size} className={styles.roseKey} aria-hidden="true" data-rose-key="">
      <circle cx={CENTER} cy={CENTER} r={OUTER} className={styles.roseRing} />
      {SCORECARD_AXIS_ORDER.map((key, index) => {
        const start = index * SLICE + GAP / 2
        const end = (index + 1) * SLICE - GAP / 2
        const [x, y] = point(KEY_LABEL, index * SLICE + SLICE / 2).split(' ')
        const on = (lit ?? emphasis) === key
        return (
          <g key={key} data-key-petal={key} data-lit={on ? 'true' : undefined}>
            <path d={wedge(OUTER - 8, start, end)} className={styles.keyPetal} />
            <text x={x} y={y} className={styles.keyLetter} textAnchor="middle" dominantBaseline="central">
              {SCORECARD_AXIS_LABELS[key].charAt(0)}
            </text>
          </g>
        )
      })}
    </svg>
  )
}
