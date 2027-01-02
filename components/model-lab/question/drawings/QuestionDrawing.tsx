'use client'

import type { DrawingProps } from '@/lib/model-lab/question/types'
import { DRAWING_WORDS } from '@/lib/model-lab/question/words'
import AfterDrawing from './AfterDrawing'
import ChancesDrawing from './ChancesDrawing'
import ForecastDrawing from './ForecastDrawing'
import PairsDrawing from './PairsDrawing'
import StepsDrawing from './StepsDrawing'
import styles from './drawings.module.css'

/** The drawing of an answer, whatever its kind, with its key and its table. */
export default function QuestionDrawing({ drawing, about, rowIs, things = 1, apart = null }: DrawingProps) {
  const opened = <K extends typeof drawing.kind>(kind: K) => (apart?.kind === kind ? (apart as Extract<typeof drawing, { kind: K }>) : null)
  if (!('said' in drawing) && drawing.day.length === 0) return null
  // The kept months alone have no level: they are drawn inside the answer's own drawing, or by the final test.
  const level = drawing.kind === 'forecast' ? drawing.level : null
  // One line through several things would join what has nothing to do with each other.
  const many = drawing.kind === 'forecast' ? !level?.day.length : drawing.kind === 'chances' && drawing.day.some((day, index) => day === drawing.day[index + 1])
  if (many) return <p className="text-body-sm text-content-secondary" data-many-things="">{things > 1 || drawing.kind === 'chances' ? DRAWING_WORDS.manyThings : DRAWING_WORDS.noLevel}</p>
  return (
    <div className={styles.drawing} data-question-drawing={drawing.kind}>
      {drawing.kind === 'pairs' ? <PairsDrawing drawing={drawing} about={about} rowIs={rowIs} />
        : drawing.kind === 'forecast' ? <ForecastDrawing drawing={{ ...drawing, level: level! }} about={about} rowIs={rowIs} apart={opened('forecast')} />
        : drawing.kind === 'chances' ? <ChancesDrawing drawing={drawing} about={about} rowIs={rowIs} apart={opened('chances')} />
        : drawing.kind === 'after' ? <AfterDrawing drawing={drawing} about={about} apart={opened('after')} />
        : <StepsDrawing drawing={drawing} about={about} rowIs={rowIs} />}
    </div>
  )
}
