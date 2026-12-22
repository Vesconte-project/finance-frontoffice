'use client'

import { useState, type CSSProperties } from 'react'
import Link from 'next/link'
import MarkedLine from '@/components/charts/MarkedLine'
import type { CountryOverview } from '@/lib/instruments/country'
import { formatInstrumentDate } from '@/lib/instruments/format'
import styles from './Country.module.css'

/** What changed in 90 days, numbered on the market's own line and listed under it. */
export default function RecentChanges({ recent }: { recent: CountryOverview['recent'] }) {
  const [active, setActive] = useState<string | null>(null)
  return (
    <>
      <MarkedLine points={recent.points} unit={recent.unit} marks={recent.marks} active={active} onActive={setActive} numbered height="clamp(10rem, 8rem + 6vw, 13rem)" />
      <ol className={styles.changes} style={{ '--items': recent.marks.length } as CSSProperties}>
        {recent.marks.map((mark, index) => {
          const body = (
            <>
              <i aria-hidden="true">{index + 1}</i>
              <div>
                <time dateTime={mark.date}>{formatInstrumentDate(mark.date)}</time>
                <strong>{mark.title}</strong>
                {mark.figure ? <span>{mark.figure}</span> : null}
              </div>
            </>
          )
          return (
            <li key={mark.key} data-on={active === mark.key ? '' : undefined} onPointerEnter={() => setActive(mark.key)} onPointerLeave={() => setActive(null)}>
              {mark.href ? <Link prefetch={false} href={mark.href} className={styles.changeItem}>{body}</Link> : <div className={styles.changeItem}>{body}</div>}
            </li>
          )
        })}
      </ol>
    </>
  )
}
