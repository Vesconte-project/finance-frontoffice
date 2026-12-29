import { useEffect, useMemo, useRef } from 'react'
import type { Choice, Phase } from '@/lib/companies/choice'
import type { Company } from '@/lib/companies/contract'
import { initialOf } from '@/lib/companies/field'
import type { Order } from '@/lib/companies/order'
import { countCompanies, NOBODY } from '@/lib/companies/words'
import CompanyRow from './CompanyRow'
import { COMPANY } from './glide'
import { useShared } from './shared'
import styles from './List.module.css'

/** The rows whose bars grow in one after the other: the rest are below the screen. */
const GROWING = 16

/** Every company: A to Z, or in the reader's order with those that miss a figure after it. */
export default function CompanyList({ choice, phase, order, open, grows, moving }: {
  choice: Choice
  phase: Phase
  order: Order | null
  open: string | null
  grows: boolean
  /** Whether the rows are on their way to another place. */
  moving: () => boolean
}) {
  const { catalogue, actions, pointed, isHeld } = useShared()
  const { companies } = catalogue
  const places = useMemo(() => new Map(companies.map((company, place) => [company, place])), [companies])
  const pressed = useRef<string | null>(null)
  const listRef = useRef<HTMLDivElement>(null)

  // Heard before the click it belongs to, also when it begins on a row that is moving away.
  useEffect(() => {
    const down = (event: PointerEvent) => {
      pressed.current = moving() ? companyAt(event.target) : null
    }
    const list = listRef.current
    list?.addEventListener('pointerdown', down, true)
    return () => list?.removeEventListener('pointerdown', down, true)
  }, [moving])

  const row = (company: Company, position: number | null, index: number) => {
    const place = places.get(company)!
    const before = companies[place - 1]
    return (
      // A row is a position, and another order puts another company in it: moving 640 rows would hold the page still.
      <CompanyRow
        key={index}
        company={company}
        place={place}
        position={position}
        turn={index < GROWING ? index : 0}
        startsLetter={!before || initialOf(before.name) !== initialOf(company.name)}
        choice={choice}
        phase={phase}
        open={open === company.symbol}
        order={open === company.symbol ? order : null}
      />
    )
  }

  return (
    <div
      ref={listRef}
      className={styles.list}
      data-list=""
      onClick={(event) => {
        // While the rows move, a press belongs to the company that was under the pointer when it began.
        const target = event.target as Element
        const symbol = target.closest('button[aria-expanded]') ? companyAt(target) : target.closest('a, button, select') ? null : pressed.current
        pressed.current = null
        if (symbol) actions.toggleCompany(symbol)
      }}
      onPointerOver={(event) => {
        if (event.pointerType !== 'touch' && !isHeld()) pointed.set(placeAt(event.target))
      }}
      onPointerLeave={() => pointed.set(null)}
      onFocus={(event) => {
        if (event.target.matches(':focus-visible')) pointed.set(placeAt(event.target))
      }}
      onBlur={() => pointed.set(null)}
    >
      {order && order.rows.length === 0 ? <p className={styles.nobody}>{NOBODY}</p> : null}
      <ol data-grows={grows ? '' : undefined}>
        {order ? order.rows.map(({ company, position }, index) => row(company, position, index)) : companies.map((company, index) => row(company, null, index))}
      </ol>
      {order && order.missing.length > 0 ? (
        <>
          <h2 id="missing" className={styles.missingHeading} tabIndex={-1} data-at="missing">
            Missing a figure <small>{countCompanies(order.missing.length)}, A to Z</small>
          </h2>
          <ol>{order.missing.map((company, index) => row(company, null, index))}</ol>
        </>
      ) : null}
    </div>
  )
}

const itemAt = (target: EventTarget | null) => (target instanceof Element ? target.closest(`[${COMPANY}]`) : null)
const companyAt = (target: EventTarget | null) => itemAt(target)?.getAttribute(COMPANY) ?? null
const placeAt = (target: EventTarget | null) => {
  const item = itemAt(target)
  return item ? Number(item.getAttribute('data-place')) : null
}
