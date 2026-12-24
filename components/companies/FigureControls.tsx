import { useId, useState } from 'react'
import SegmentedControl from '@/components/ui/SegmentedControl'
import type { Choice, ChosenFigure } from '@/lib/companies/choice'
import { capital, FIGURE_WORDS } from '@/lib/companies/figures'
import { writeShare } from '@/lib/companies/format'
import { rulesOf } from '@/lib/companies/choice'
import { shareOf, type Direction } from '@/lib/companies/order'
import { DIRECTION_WORD, directionFirst, stepWords, weightLabel } from '@/lib/companies/words'
import { LEG } from './glide'
import { useShared } from './shared'
import type { Size } from './useSize'
import styles from './Figures.module.css'

const DIRECTIONS: readonly Direction[] = ['high', 'low']
const SHORT = { high: { label: DIRECTION_WORD.high }, low: { label: DIRECTION_WORD.low } }
const LONG = { high: { label: directionFirst('high') }, low: { label: directionFirst('low') } }

/** Direction and weight, under the figure they belong to, with the step that is still missing. */
export default function FigureControls({ figure, choice, size, place }: { figure: ChosenFigure; choice: Choice; size: Size; place: 'rail' | 'column' }) {
  const { actions } = useShared()
  const hint = useId()
  const { key, direction, weight, typed } = figure
  const words = FIGURE_WORDS[key]
  const step = stepWords(figure, choice)
  const alone = choice.chosen.length < 2
  const inColumn = place === 'column'
  const asksWeight = !alone && !(inColumn && !direction)
  return (
    <div
      className={styles.controls}
      role="group"
      aria-label={words.name}
      aria-describedby={hint}
      data-at={`controls:${key}`}
      data-next={!direction ? 'direction' : step ? 'weight' : undefined}
      {...{ [LEG]: `controls:${key}` }}
    >
      <p className={styles.calculation}>{words.calculation}</p>
      <p className={styles.label}>
        <span id={hint} className={styles.hint} data-rest={step ? undefined : ''}>{step ?? capital(words.period)}</span>
        {alone || (step && direction) ? null : <span className={styles.over} aria-hidden="true">Weight</span>}
      </p>
      <div className={styles.line}>
        <span className={styles.direction} data-at={`direction:${key}`}>
          <SegmentedControl
            options={DIRECTIONS}
            optionDetails={size === 'phone' ? LONG : SHORT}
            value={direction}
            onChange={(next) => actions.direct(key, next)}
            ariaLabel={`${words.name}: which comes first`}
          />
        </span>
        {inColumn && !direction ? <span className={styles.ask} aria-hidden="true">Choose a direction</span> : null}
        {asksWeight ? (
          <label className={styles.weight}>
            <span className={styles.word}>{inColumn ? weightLabel(figure, choice) : 'Weight'}</span>
            <WeightBox key={key} figure={figure} name={words.name} describedBy={hint} invalid={typed !== '' && weight === null} />
          </label>
        ) : null}
        {inColumn ? <ShareOfOrder figure={figure} choice={choice} /> : null}
      </div>
    </div>
  )
}

function WeightBox({ figure: { key, typed }, name, describedBy, invalid }: { figure: ChosenFigure; name: string; describedBy: string; invalid: boolean }) {
  const { actions } = useShared()
  const [draft, setDraft] = useState({ read: typed, text: typed })
  // The board read the number, or put another one here (a saved ranking).
  if (draft.read !== typed) setDraft({ read: typed, text: typed })
  return (
    <input
      value={draft.text}
      aria-label={`${name}: weight`}
      aria-describedby={describedBy}
      aria-invalid={invalid || undefined}
      inputMode="numeric"
      maxLength={5}
      autoComplete="off"
      data-at={`weight:${key}`}
      onChange={(event) => {
        setDraft({ read: typed, text: event.target.value })
        actions.typeWeight(key, event.target.value)
      }}
      onBlur={actions.readWeights}
      onKeyDown={(event) => {
        if (event.key !== 'Enter') return
        // The focus moves on, and the same key must not press the button it lands on.
        event.preventDefault()
        actions.enterWeight()
      }}
    />
  )
}

/** A weight already says its share when the weights add up to 100. */
function ShareOfOrder({ figure, choice }: { figure: ChosenFigure; choice: Choice }) {
  const rules = rulesOf(choice)
  const rule = rules.find((one) => one.key === figure.key)
  const total = rules.reduce((sum, one) => sum + one.weight, 0)
  if (!rule || figure.weight === null || rules.length < 2 || total === 100) return null
  return <span className={styles.share}>{writeShare(shareOf(rule, rules))}</span>
}
