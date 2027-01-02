import { ChevronDown } from 'lucide-react'
import { useEffect, useRef, type CSSProperties } from 'react'
import { BareSelect } from '@/components/ui/Select'
import type { ChosenFigure, Choice, Phase } from '@/lib/companies/choice'
import { rulesOf } from '@/lib/companies/choice'
import { lettersOf } from '@/lib/companies/field'
import { FIGURE_WORDS } from '@/lib/companies/figures'
import { writeShare } from '@/lib/companies/format'
import { shareOf, type Order } from '@/lib/companies/order'
import { countCompanies, directionFirst } from '@/lib/companies/words'
import FigureIcon from './FigureIcon'
import FigureTile, { hue } from './FigureTile'
import { MissingLink } from './Lead'
import { useShared } from './shared'
import type { Size } from './useSize'
import styles from './List.module.css'

/** How many companies, and what each column is. It stays on screen while the list is read. */
export default function ListHeading({ choice, order, phase, size, orders }: { choice: Choice; order: Order | null; phase: Phase; size: Size; orders: number }) {
  const { catalogue, actions } = useShared()
  const columns = choice.chosen.length > 0 ? <Columns choice={choice} phase={phase} size={size} /> : null
  return (
    <div className={styles.heading} data-list-heading="">
      <div className={styles.count}>
        <h2 tabIndex={-1} data-at="count">
          {order ? countCompanies(order.rows.length) : `${countCompanies(catalogue.companies.length)}, A to Z`}
        </h2>
        {order && order.missing.length > 0 ? <MissingLink count={order.missing.length} onGo={actions.toMissing} /> : null}
      </div>
      {order ? columns : null}
      {order ? null : <span className={styles.codeHead}>Code</span>}
      {choice.chosen.length > 1 && order ? null : (
        <>
          <span className={styles.sectorHead}>Sector</span>
          <span className={styles.placeHead}>Listed in</span>
        </>
      )}
      {order ? null : columns}
      {order ? null : <LetterChoice />}
      <HeadingLight orders={orders} />
    </div>
  )
}

function Columns({ choice, phase, size }: { choice: Choice; phase: Phase; size: Size }) {
  const rules = rulesOf(choice)
  return (
    <div className={styles.values} data-columns="">
      {choice.chosen.map((figure) => {
        const rule = rules.find((one) => one.key === figure.key)
        const share = rule && rules.length > 1 && figure.weight !== null ? shareOf(rule, rules) : null
        return (
          <div key={figure.key} className={styles.column} style={{ ...hue(figure), '--share': `${share ?? 0}%` } as CSSProperties}>
            {phase === 'ordered' && size === 'desk' ? (
              <FigureTile figure={figure.key} choice={choice} place="column" size={size} full={false} first={false} />
            ) : (
              <>
                <b><FigureIcon figure={figure.key} /><span>{FIGURE_WORDS[figure.key].name}</span></b>
                <ColumnWords figure={figure} counted={rule !== undefined} many={rules.length > 1} share={share} phase={phase} />
              </>
            )}
          </div>
        )
      })}
    </div>
  )
}

/** On a small screen, where the controls fold away, the column says how it counts. */
function ColumnWords({ figure, counted, many, share, phase }: { figure: ChosenFigure; counted: boolean; many: boolean; share: number | null; phase: Phase }) {
  if (phase !== 'ordered') return null
  if (!counted || !figure.direction) return <span className={styles.said}><span>Not counted</span></span>
  return (
    <span className={styles.said}>
      <span>{directionFirst(figure.direction)}</span>
      {many ? <span data-share={share === null ? undefined : ''}>{share === null ? 'Add a weight' : writeShare(share)}</span> : null}
    </span>
  )
}

function LetterChoice() {
  const { catalogue, actions } = useShared()
  return (
    <span className={styles.letterChoice}>
      <BareSelect aria-label="Go to letter" value="" onChange={(event) => actions.toLetter(event.target.value)}>
        <option value="">Letter</option>
        {lettersOf(catalogue.companies.map(({ name }) => name)).map((letter) => <option key={letter}>{letter}</option>)}
      </BareSelect>
      <ChevronDown aria-hidden="true" />
    </span>
  )
}

/** A short light runs along the heading each time the order is another one. */
function HeadingLight({ orders }: { orders: number }) {
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    if (orders === 0) return
    const run = ref.current?.animate(
      [{ opacity: 0, transform: 'translateX(-30%)' }, { opacity: 1, offset: 0.2 }, { opacity: 0, transform: 'translateX(380%)' }],
      { duration: 1300, easing: 'cubic-bezier(.2, .8, .2, 1)' },
    )
    return () => run?.cancel()
  }, [orders])
  return <i ref={ref} className={styles.light} aria-hidden="true" />
}
