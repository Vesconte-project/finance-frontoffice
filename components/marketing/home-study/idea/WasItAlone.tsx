'use client'

import Link from 'next/link'
import { useState } from 'react'
import Drawn from './Drawn'
import { answerFor, last, MOVERS, TYPICAL, type Mover } from './moves-example'
import styles from './WasItAlone.module.css'

const TOP = 4.8
const BOTTOM = -12.8
const ALL = Object.keys(MOVERS) as Mover[]
const across = (index: number) => (index / (TYPICAL.length - 1)) * 100
const down = (change: number) => ((TOP - change) / (TOP - BOTTOM)) * 100
const signed = (change: number) => `${change < 0 ? '\u2212' : '+'}${Math.abs(change)}%`
const trace = (path: readonly number[]) =>
  path.map((change, index) => `${index ? 'L' : 'M'}${across(index).toFixed(2)} ${down(change).toFixed(2)}`).join('')

/** A name's own height, 32px, as a share of the shortest plot: names never stand closer than this. */
const ROW = (32 / 440) * 100

/** Where each name stands: at the end of its line, or as near to it as its neighbours allow. `ends` run from top to bottom. */
function standing(ends: readonly number[]): number[] {
  const groups: { sum: number; count: number }[] = []
  ends.forEach((end, index) => {
    const group = { sum: end - index * ROW, count: 1 }
    for (let above = groups.at(-1); above && above.sum / above.count > group.sum / group.count; above = groups.at(-1)) {
      group.sum += above.sum
      group.count += above.count
      groups.pop()
    }
    groups.push(group)
  })
  return groups.flatMap(({ sum, count }) => Array<number>(count).fill(sum / count)).map((start, index) => start + index * ROW)
}

type End = Mover | 'typical'
const endOf = (id: End) => down(last(id === 'typical' ? TYPICAL : MOVERS[id].path))

type LineState = { 'data-on'?: true; 'data-run'?: true; 'data-pointed'?: true }

function Line({ path, className, ...state }: { path: readonly number[]; className: string } & LineState) {
  return (
    <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" className={`${styles.line} ${className}`} {...state}>
      <path d={trace(path)} vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

/** One company's month beside the five it moves with most. Pressing any of them makes it the question. */
export default function WasItAlone() {
  const [asked, setAsked] = useState<Mover>('nvidia')
  const [pressed, setPressed] = useState(false)
  const [pointed, setPointed] = useState<Mover | null>(null)
  const { name, ticker, path, ties } = MOVERS[asked]
  const { answer, reading } = answerFor(asked)

  const shown = ([asked, ...ties, 'typical'] as End[]).sort((a, b) => endOf(a) - endOf(b))
  const stands = standing(shown.map(endOf))
  const top = (id: End) => `${(shown.includes(id) ? stands[shown.indexOf(id)] : endOf(id)).toFixed(2)}%`

  return (
    <section className={styles.section} aria-labelledby="was-it-alone">
      <div className={styles.words}>
        <p className={styles.example} data-field-obstacle>Example figures</p>
        <div aria-live="polite" aria-atomic="true">
          <h2 id="was-it-alone" data-field-obstacle>
            <span className={styles.question}>Was {name} alone?</span> <span className={styles.answer}>{answer}</span>
          </h2>
          <p className={styles.reading} data-field-obstacle>{reading}</p>
        </div>
      </div>

      <Drawn className={styles.drawing} data-field-obstacle>
        <div className={styles.plot}>
          <span aria-hidden="true" className={styles.level} style={{ top: `${down(0)}%` }} />
          <Line path={TYPICAL} className={styles.typical} data-on />
          {ALL.map((id) => (
            <Line
              key={id}
              path={MOVERS[id].path}
              className={styles.tie}
              data-on={ties.includes(id) || undefined}
              data-pointed={pointed === id || undefined}
            />
          ))}
          <Line key={asked} path={path} className={styles.asked} data-run={pressed || undefined} />
          <span aria-hidden="true" className={styles.origin} style={{ top: `${down(0)}%` }} />

          <div aria-hidden="true" className={styles.stops}>
            <svg key={asked} viewBox="0 0 100 100" preserveAspectRatio="none">
              {shown.map((id, index) => Math.abs(stands[index] - endOf(id)) > 0.4 && (
                <path key={id} d={`M0 ${endOf(id).toFixed(2)}L100 ${stands[index].toFixed(2)}`} vectorEffect="non-scaling-stroke" />
              ))}
            </svg>
            {(['typical', ...ALL] as End[]).map((id) => (
              <i key={id} data-shown={shown.includes(id) || undefined} data-asked={id === asked || undefined} style={{ top: `${endOf(id)}%` }} />
            ))}
          </div>

          <ul className={styles.ends}>
            <li className={styles.typicalEnd} data-shown style={{ top: top('typical') }}>
              <span className={styles.change}>{signed(last(TYPICAL))}</span>
              <span>Typical<span className={styles.wide}> company</span></span>
            </li>
            {ALL.map((id) => (
              <li key={id} data-shown={shown.includes(id) || undefined} data-asked={id === asked || undefined} style={{ top: top(id) }}>
                <button
                  type="button"
                  aria-pressed={id === asked}
                  onPointerEnter={() => setPointed(id)}
                  onPointerLeave={() => setPointed(null)}
                  onFocus={() => setPointed(id)}
                  onBlur={() => setPointed(null)}
                  onClick={() => {
                    setPressed(true)
                    setAsked(id)
                  }}
                >
                  <span className={styles.change}>{signed(last(MOVERS[id].path))}</span>
                  <span className={styles.name}>{MOVERS[id].name}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>

        <div className={styles.foot}>
          <span>A month ago</span>
          <span>Now</span>
          <span className={styles.cue}>Press a name</span>
        </div>
      </Drawn>

      <div className={styles.after}>
        <p data-field-obstacle>In this example, the five moved most like {name} over the past year. That does not say why.</p>
        <Link prefetch={false} href={`/stocks/${ticker}/relationships`} data-field-obstacle>See what {name} moves with</Link>
      </div>
    </section>
  )
}
