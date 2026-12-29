'use client'

import { useRef, useState } from 'react'
import MissingValue from '@/components/ui/MissingValue'
import { MISSING_REASON } from '@/lib/missing-value'
import { rowDay, written } from '@/lib/model-lab/question/numbers'
import type { Answer } from '@/lib/model-lab/question/types'
import { NOW_HEAD, seeThings, timesUnder } from '@/lib/model-lab/question/words'
import parts from '../parts/parts.module.css'

type Many = Extract<NonNullable<Answer['now']>, { things: unknown }>
const FEW = 10

/** What a forecast about more than one thing says now of each. A thing can be there twice, so its place is its key. */
export default function NowOfMany({ now }: { now: Many }) {
  const [all, setAll] = useState(false)
  const table = useRef<HTMLDivElement>(null)
  const chance = now.unit === 'in_100'
  const moves = !chance && now.things.some((one) => one.change !== null)
  const missing = <MissingValue variant="label" reason={MISSING_REASON.notKnown} />
  return (
    <div className="mt-4" data-now-of-many="">
      <div ref={table} className={parts.scroll} role="region" aria-label={NOW_HEAD.says} tabIndex={0} data-scroll-x="" data-lenis-prevent-horizontal="">
        <table className={parts.table}>
          <thead><tr><th scope="col">{NOW_HEAD.thing}</th><th scope="col">{NOW_HEAD.until}</th><th scope="col" className={parts.figure}>{NOW_HEAD.says}</th>{moves ? <th scope="col" className={parts.figure}>{NOW_HEAD.change}</th> : null}</tr></thead>
          <tbody>
            {(all ? now.things : now.things.slice(0, FEW)).map((one, index) => (
              <tr key={index}>
                <th scope="row">{one.name}</th>
                <td>{one.until ? rowDay(one.until, 'day') : NOW_HEAD.none}</td>
                <td className={parts.figure}>{one.value === null ? missing : chance ? timesUnder(one.value) : written(one.value, now.unit)}</td>
                {moves ? <td className={parts.figure}>{one.change === null ? missing : written(one.change, now.change_unit, { signed: true })}</td> : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {now.things.length > FEW && !all ? <button type="button" className={parts.quiet} onClick={() => { setAll(true); table.current?.focus({ preventScroll: true }) }}>{seeThings(now.things.length)}</button> : null}
    </div>
  )
}
