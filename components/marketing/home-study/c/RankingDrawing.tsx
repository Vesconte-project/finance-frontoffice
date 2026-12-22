'use client'

import { ShieldCheck, Sprout, Tag, type LucideIcon } from 'lucide-react'
import type { CSSProperties } from 'react'
import MissingValue from '@/components/ui/MissingValue'
import { MISSING_REASON } from '@/lib/missing-value'
import { pointing } from './pointing'
import { rove } from './roving'
import { COMPANIES, MEASURES, placesBy, type Measure, type Order, type Ranked } from './sample-week'
import { useGlide } from './use-glide'
import styles from './Drawings.module.css'

const ICONS: readonly LucideIcon[] = [ShieldCheck, Tag, Sprout]

/**
 * The ten companies under the lens and what their scores are made of, as on the rankings page.
 * Another order moves the rows; the next ten fill the same rows.
 */
export default function RankingDrawing({ rows, from, order, company, pointed, tall, rise, measure, onOrder, onChoose, onPoint }: {
  rows: readonly Ranked[]
  /** The place of the first of them in the whole ranking, from 0. */
  from: number
  order: Order
  company: number
  pointed: number | null
  tall: boolean
  rise: boolean
  /** The measure being pointed at beside the drawing. */
  measure: Measure | null
  onOrder: (order: Order) => void
  onChoose: (company: number) => void
  onPoint: (company: number | null) => void
}) {
  const widths = useGlide(rows.flatMap((row) => row.parts.map((part) => part ?? 0)), { rise, ms: 420 })
  const places = placesBy(rows, order)
  const read = measure ?? (order === 'score' ? null : order)
  return (
    <div className={styles.ranking} data-tall={tall || undefined}>
      <div className={styles.columns}>
        <span className={styles.parts}>
          {MEASURES.map((item, index) => {
            const Icon = ICONS[index]
            return (
              <button key={item.key} type="button" className={styles.measure} data-tone={`rank-${index + 1}`} aria-pressed={order === index} style={{ flexGrow: item.weight }} onClick={() => onOrder(order === index ? 'score' : (index as Measure))}>
                <Icon size={16} strokeWidth={1.7} aria-hidden="true" />{item.label}<small>{item.weight}%</small>
              </button>
            )
          })}
        </span>
        <button type="button" className={styles.measure} aria-pressed={order === 'score'} onClick={() => onOrder('score')}>Score</button>
      </div>
      <ol className={styles.rows} start={from + 1} onKeyDown={rove} onPointerLeave={() => onPoint(null)}>
        {rows.map((row, index) => {
          const item = COMPANIES[row.company], place = from + index + 1
          return (
            <li key={index} style={{ '--place': places[index] } as CSSProperties}>
              <button
                type="button" data-mark={places[index]} className={styles.row} aria-pressed={row.company === company} data-lit={pointed === row.company || undefined}
                tabIndex={row.company === company ? 0 : -1}
                aria-label={`${place}. ${item.name}, score ${row.score}. ${MEASURES.map((part, at) => `${part.label} ${row.parts[at] ?? MISSING_REASON.notScored}`).join(', ')}`}
                onPointerMove={(event) => { if (pointing(event)) onPoint(row.company) }}
                onFocus={() => onPoint(row.company)} onBlur={() => onPoint(null)} onClick={() => onChoose(row.company)}
              >
                <span className={styles.place}>{String(place).padStart(2, '0')}</span>
                <span className={styles.who}>{item.name}</span>
                <span className={styles.parts}>
                  {row.parts.map((part, at) => (
                    <span key={at} className={styles.part} data-tone={`rank-${at + 1}`} data-off={(read !== null && read !== at) || undefined} data-read={read === at || undefined} style={{ flexGrow: MEASURES[at].weight }}>
                      <span className={styles.trackLine}><span className={styles.fill} style={{ width: `${widths[index * 3 + at] ?? 0}%` }} /></span>
                      {part === null
                        ? <MissingValue className={styles.missing} reason={MISSING_REASON.notScored} variant="label" />
                        : <span className={styles.partValue}>{part}</span>}
                    </span>
                  ))}
                </span>
                <span className={styles.score}>{row.score}</span>
              </button>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
