import { memo, type CSSProperties } from 'react'
import type { Choice, ChosenFigure, Phase } from '@/lib/companies/choice'
import type { Company } from '@/lib/companies/contract'
import { initialOf } from '@/lib/companies/field'
import type { Order } from '@/lib/companies/order'
import { placeOfListing } from '@/lib/exchange-names'
import CompanyValues, { type Counts } from './CompanyValues'
import { COMPANY } from './glide'
import OpenCompany from './OpenCompany'
import styles from './List.module.css'

/**
 * One company. The whole row opens its card. A to Z it reads as the index of an atlas; in an
 * order it leads with its position, and with one figure alone sector and listing stay.
 */
const CompanyRow = memo(function CompanyRow({ company, place, position, turn, startsLetter, choice, phase, open, order }: {
  company: Company
  /** Its place A to Z, from 0: how the clouds and the field of dots know it. */
  place: number
  /** Null A to Z, and in an order for a company that misses a figure. */
  position: number | null
  /** Its bars grow in after those of the rows above it. */
  turn: number
  startsLetter: boolean
  choice: Choice
  phase: Phase
  open: boolean
  /** Given to the open company only: the others are not drawn again because of it. */
  order: Order | null
}) {
  const ordered = phase === 'ordered'
  const { chosen, counted } = choice
  const counts = (figure: ChosenFigure): Counts =>
    position === null || !counted.includes(figure.key) ? 'no' : counted.length === 1 ? 'alone' : 'among'
  const values = chosen.length > 0 ? <CompanyValues company={company} chosen={chosen} counts={counts} /> : null
  const from = ordered && chosen.length > 1 ? null : (
    <>
      <span className={styles.sector}>{company.sector}</span>
      <span className={styles.place}>{placeOfListing(company)}</span>
    </>
  )
  return (
    <li
      className={styles.item}
      {...{ [COMPANY]: company.symbol }}
      data-place={place}
      data-letter={!ordered && startsLetter ? initialOf(company.name) : undefined}
      data-open={open ? '' : undefined}
      style={{ '--turn': turn } as CSSProperties}
    >
      <div className={styles.row} data-row="">
        <span className={styles.rank} aria-hidden={ordered ? undefined : 'true'}>
          {ordered ? (position === null ? '' : String(position).padStart(2, '0')) : startsLetter ? initialOf(company.name) : ''}
        </span>
        <button type="button" className={styles.name} aria-expanded={open} data-at={`company:${company.symbol}`}>
          <span>{company.name}</span>
          {ordered ? <span className={styles.code}>{company.symbol}</span> : null}
        </button>
        <span className={styles.cells}>
          {ordered ? null : <span className={styles.code}>{company.symbol}</span>}
          {from}
          {values}
        </span>
      </div>
      {open ? <OpenCompany key={company.symbol} company={company} place={place} choice={choice} order={order} /> : null}
    </li>
  )
})

export default CompanyRow
