import MissingValue from '@/components/ui/MissingValue'
import { MISSING_REASON } from '@/lib/missing-value'
import { PICK_READING_CONTENT, type PickReadingKey } from '@/lib/picks-content'
import type { BoardRow } from '@/lib/ranking-board'
import { measureIcon } from './measure-icons'
import styles from './RankingBoard.module.css'

/** A measure's share of the row: its weight, or an equal part when the ranking fixes none. */
function shares(reading: PickReadingKey): number[] {
  return PICK_READING_CONTENT[reading].measures.map((measure) => (measure.weight ? Number.parseFloat(measure.weight) : 100 / 3))
}

/** One company's score in each measure, as bars. */
export function RowParts({ row, reading }: { row: BoardRow; reading: PickReadingKey }) {
  const grow = shares(reading)
  return (
    <span className={styles.parts}>
      {PICK_READING_CONTENT[reading].measures.map((measure, index) => {
        const score = row.parts[index] ?? null
        return (
          // Keyed by place, not by name: a new ranking moves the same bar.
          <span key={index} className={styles.part} data-measure={index + 1} style={{ flexGrow: grow[index] }}>
            <span className={styles.track} aria-hidden="true"><span className={styles.fill} style={{ width: `${score ?? 0}%` }} /></span>
            <span className="sr-only">{measure.label}: </span>
            <span className={styles.value}>{score ?? <MissingValue reason={MISSING_REASON.notScored} subject={measure.label} />}</span>
          </span>
        )
      })}
    </span>
  )
}

/** The measures' names over their bars. */
export function HeadParts({ reading }: { reading: PickReadingKey }) {
  const grow = shares(reading)
  return (
    <span className={styles.headParts}>
      {PICK_READING_CONTENT[reading].measures.map((measure, index) => {
        const Icon = measureIcon(measure.key)
        return (
          <span key={index} className={styles.headPart} data-measure={index + 1} style={{ flexGrow: grow[index] }}>
            <Icon className={styles.headIcon} strokeWidth={1.7} aria-hidden="true" />
            <span className={styles.headName}>{measure.short}</span>
            <span className={styles.headBrief} aria-hidden="true">{measure.brief ?? measure.short}</span>
            {measure.weight ? <span className={styles.headWeight}>{measure.weight}</span> : null}
          </span>
        )
      })}
    </span>
  )
}
