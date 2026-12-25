'use client'

import Link from 'next/link'
import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { buttonClass } from '@/components/ui/Button'
import Themed from '../../one/apple/Themed'
import { CHOICES, FIRST, runOf, signed, TITLES, type Choice, type Run, type Slot, type Thesis as Words } from './example'
import { setSure, useSure, type Sure } from './sure'
import styles from './Thesis.module.css'
import { ARRIVES, Foot, LOW, Narrow, STATION, Wide } from './Track'

/** The sentence in rows, so that the line under it knows where each one ends: three on a wide screen, eight on a narrow one. */
type Phrase = (slot: Slot, after?: string) => ReactNode
const WIDE_ROWS: ((phrase: Phrase, rises: boolean) => ReactNode)[] = [
  (phrase, rises) => <>Will my 8 stocks {phrase('job')} {rises ? null : <>{phrase('against')} </>}over {phrase('days', '?')}</>,
  (phrase) => <>A {phrase('model')} model reads momentum, volatility</>,
  (phrase) => <>and liquidity features, buys at {phrase('sure')} and pays 5 + 2 bps.</>,
]
const NARROW_ROWS: typeof WIDE_ROWS = [
  () => <>Will my 8 stocks</>,
  (phrase, rises) => <>{phrase('job')} {rises ? null : <>{phrase('against')} </>}over</>,
  (phrase) => phrase('days', '?'),
  (phrase) => <>A {phrase('model')} model</>,
  () => <>reads momentum, volatility</>,
  () => <>and liquidity features,</>,
  (phrase) => <>buys at {phrase('sure')} and pays</>,
  () => <>5 + 2 bps.</>,
]

/** There and back under each row, with a round turn at the end of it. `out`: how far beyond the words' edge it turns on the left, where they begin. `last`: how far the line goes under the last one. */
function winding(rows: number, pitch: number, half: number, out: number, low: number, last: string) {
  const r = pitch / 2, top = low - pitch * rows
  let way = `M${-half} ${top}`
  for (let row = 0; row < rows; row += 1) way += row % 2 ? `H${r - half - out}a${r} ${r} 0 0 0 0 ${pitch}` : `H${half - r}a${r} ${r} 0 0 1 0 ${pitch}`
  return way + last
}
const LINE = {
  wide: winding(3, 88, 676, 28, LOW, `H${STATION}`),
  narrow: winding(7, 52, 175, 12, 0, 'H-480'),
}

export default function Thesis({ id }: { id: string }) {
  const sure = useSure()
  const [words, setWords] = useState<Words>(FIRST)
  const [open, setOpen] = useState<Slot | null>(null)
  const [turn, setTurn] = useState(0)
  const root = useRef<HTMLDivElement>(null)
  const hill = useRef<HTMLDivElement>(null)
  const panel = useId()
  const thesis = { ...words, sure: `${sure}` }
  const run = runOf(thesis)
  const name = thesis.against

  useEffect(() => {
    if (!open) return
    const away = (event: PointerEvent) => {
      if (!(event.target instanceof Element) || !event.target.closest('[data-slot]')) setOpen(null)
    }
    const leave = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      const phrase = [...root.current!.querySelectorAll<HTMLElement>(`[data-slot="${open}"] > button`)].find((button) => button.offsetParent)
      setOpen(null)
      phrase?.focus()
    }
    document.addEventListener('pointerdown', away)
    document.addEventListener('keydown', leave)
    return () => {
      document.removeEventListener('pointerdown', away)
      document.removeEventListener('keydown', leave)
    }
  }, [open])

  const choose = (slot: Slot, key: string) => {
    if (slot === 'sure') setSure(Number(key) as Sure)
    else setWords((now) => ({ ...now, [slot]: key }))
    setOpen(null)
    setTurn((now) => now + 1)
  }
  const test = () => {
    setTurn((now) => now + 1)
    const place = hill.current?.getBoundingClientRect()
    // The hill comes into view with its report, if it is not there.
    if (place && place.bottom > window.innerHeight + 60) {
      const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      window.scrollBy({ top: Math.min(place.top - 72, place.bottom - window.innerHeight + 44), behavior: still ? 'auto' : 'smooth' })
    }
  }

  const phraseIn = (frame: 'wide' | 'narrow', slot: Slot, after?: string) => {
    const choices: readonly Choice[] = CHOICES[slot]
    const chosen = choices.find(({ key }) => key === thesis[slot])!
    const opened = open === slot
    return (
      <span className={styles.slot} data-slot={slot}>
        <button type="button" className={styles.phrase} aria-expanded={opened} aria-controls={opened ? `${panel}-${frame}` : undefined} onClick={() => setOpen(opened ? null : slot)}>{chosen.says}</button>{after}
        {opened ? (
          <span id={`${panel}-${frame}`} className={styles.panel} role="group" aria-label={TITLES[slot]}>
            <span className={styles.asks}>{TITLES[slot]}</span>
            {choices.map(({ key, name: called, hint }) => (
              <button key={key} type="button" className={styles.option} aria-pressed={key === chosen.key} onClick={() => choose(slot, key)}>
                {called}{hint ? <span>{hint}</span> : null}
              </button>
            ))}
          </span>
        ) : null}
      </span>
    )
  }
  const rows = (frame: 'wide' | 'narrow') => (frame === 'wide' ? WIDE_ROWS : NARROW_ROWS).map((row, order) => <span key={order} className={styles.row}><span>{row((slot, after) => phraseIn(frame, slot, after), thesis.job === 'rise')} </span></span>)
  const again = turn ? { key: turn, 'data-again': '' } : {}

  return (
    <div ref={root} className={styles.board}>
      <div className={styles.head}>
        <h2 id={id}>Test your own idea</h2>
        <Link href="/lab/new" prefetch={false} className={buttonClass({ variant: 'secondary' })}>Write yours</Link>
      </div>

      <div className={styles.wide}>
        <Themed file="front-c-sheet" type="svg" width={1920} height={560} className={styles.above} />
        <svg className={styles.line} viewBox="-960 -548 1920 548" aria-hidden="true"><path d={LINE.wide} /></svg>
        <p className={styles.sentence}>{rows('wide')}</p>
      </div>
      <div className={styles.narrow}>
        <svg className={styles.line} viewBox="-240 -364 480 416" aria-hidden="true"><path d={LINE.narrow} /></svg>
        <p className={styles.sentence}>{rows('narrow')}</p>
      </div>

      <div className={styles.test}>
        <span>Past prices. Not a forecast.</span>
        <button type="button" className={buttonClass()} onClick={test}>Run test</button>
      </div>

      <div ref={hill} className={styles.hill}>
        <span className={styles.start} data-start />
        <div className={styles.wide}>
          <Themed file="next-atlas-up-desk" width={1920} height={832} className={styles.place} alt="A laser survey of the Tehachapi Loop from straight above. A railway climbs round a hill and passes over its own tunnel." />
          <Themed file="next-atlas-up-lines-desk" type="svg" width={1920} height={832} className={styles.place} />
          <Themed file="front-c-loop-top" width={744} height={67} className={styles.top} />
          <svg className={styles.figures} viewBox="-960 -100 1920 932" aria-hidden="true"><g {...again} fill="none"><Wide run={run} name={name} /></g></svg>
        </div>
        <div className={styles.narrow}>
          <Themed file="next-atlas-up-tablet" narrow="next-atlas-up-phone" width={640} height={462} className={styles.place} alt="A laser survey of the Tehachapi Loop from straight above. A railway climbs round a hill and passes over its own tunnel." />
          <Themed file="next-atlas-up-lines-narrow" type="svg" width={640} height={462} className={styles.sheet} />
          <svg className={styles.figures} viewBox="-320 0 640 462" aria-hidden="true"><g {...again} fill="none"><Narrow run={run} /></g></svg>
        </div>
      </div>

      <Report run={run} name={name} again={again} />
    </div>
  )
}

/** What came of it, in the words of the lab's report: beside the benchmark, after costs, and marked as an example. */
function Report({ run, name, again }: { run: Run; name: string; again: { key?: number; 'data-again'?: string } }) {
  const behind = run.mean < 0
  const { key, ...marks } = again
  return (
    <div className={styles.report} style={{ '--wide-at': Math.round(ARRIVES.wide), '--narrow-at': Math.round(ARRIVES.narrow) } as CSSProperties} aria-live="polite">
      <div key={key} {...marks} className={styles.words}>
        <p className={styles.run}><b>This run</b><span>Example</span></p>
        <p className={styles.great} data-behind={behind || undefined}><strong>{signed(run.mean)} pts</strong> <span>a year {behind ? 'behind' : 'ahead of'} {name}, after costs</span></p>
        <dl>
          <div><dt>Years ahead</dt><dd>{run.ahead} of {run.years.length}</dd></div>
          <div><dt>Worst fall</dt><dd>−{run.worst}%</dd></div>
          <div><dt>Gaining days</dt><dd>{run.gaining}%</dd></div>
        </dl>
        {behind ? null : <p className={styles.live}><i aria-hidden="true" />Live <span>Daily calls and alerts</span></p>}
      </div>
      <svg key={key ? `foot-${key}` : 'foot'} {...marks} className={`${styles.figures} ${styles.foot}`} viewBox="-195 0 390 176" aria-hidden="true"><g fill="none"><Foot run={run} name={name} /></g></svg>
      <Link href="/lab/new" prefetch={false} className={`${buttonClass({ variant: 'secondary' })} ${styles.yours}`}>Write yours</Link>
    </div>
  )
}
