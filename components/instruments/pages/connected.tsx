'use client'

import type { ReactNode } from 'react'
import Link from 'next/link'
import Answered from '@/components/instruments/Answered'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import type { Answer } from '@/lib/instruments/answer'
import type { CountryLinks } from '@/lib/instruments/countries'
import styles from './Connected.module.css'

/**
 * What a country, or an indicator of one, is tied to, each with its reason. One without a page is a name. Where there
 * is no tie it draws `waiting`; without one it is on the page only once there is a tie. `around` is its chapter, on a page that has none for it.
 */
export function ConnectedBlock({ links, waiting, around = (inside) => inside, ...at }: { name: string; /** The address the reader is at. */ page: string; /** The tab's first answer, which says for all of them that a limit is reached. */ first: Promise<Answer<unknown>>; links: Promise<Answer<CountryLinks>>; waiting?: ReactNode; around?: (inside: ReactNode) => ReactNode }) {
  return (
    <Answered answer={links} ticker={at.name} {...at} name="Connected to" limit="instrument" minHeight="12rem" quiet={waiting === undefined} around={around}>
      {(came) => (came.links.length ? around(
        <InstrumentPanel>
          <ul className={styles.links} aria-label="Connected to">
            {came.links.map(({ key, kind, name, href, reason }) => (
              <li key={key}>
                <span>{kind}</span>
                {href ? <Link prefetch={false} href={href} data-analytics-id="instrument_connected">{name}</Link> : <strong>{name}</strong>}
                <small>{reason}</small>
              </li>
            ))}
          </ul>
        </InstrumentPanel>,
      ) : waiting ?? null)}
    </Answered>
  )
}
