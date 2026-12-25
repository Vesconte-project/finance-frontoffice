'use client'

import Link from 'next/link'
import { useEffect, useId, useRef, useState, type CSSProperties } from 'react'
import { buttonClass } from '@/components/ui/Button'
import SegmentedControl from '@/components/ui/SegmentedControl'
import { osm } from '../../../next/sources/links'
import Themed from '../../../one/apple/Themed'
import BrowserWindow from '../../../window/BrowserWindow'
import Caption, { osmShort } from '../Caption'
import edge from '../edge.module.css'
import { chartOf, HIGH } from './chart'
import { DAYS, LAST, MODELS, runOf, STOCKS, SURES, type Stock, type Thesis } from './example'
import styles from './Idea.module.css'
import Loop, { HOME, Years } from './Loop'
import { useShow, type Shown } from './useShow'

const HILL = 'A laser survey of the Tehachapi Loop from straight above. A railway climbs round a hill and passes over its own tunnel.'
const sures = Object.fromEntries(SURES.map((key) => [key, { label: `${key}%` }]))
const count = (stocks: Thesis['stocks']) => `${stocks.length} ${stocks.length === 1 ? 'stock' : 'stocks'}`

/**
 * A model is made in a window of the lab: stocks, three choices, Run test. The line that leaves the button goes once round
 * the railway loop, which is the test, and comes out as the curve of the report. Whole and finished without any script.
 */
export default function Idea({ id }: { id: string }) {
  const root = useRef<HTMLElement>(null)
  const hill = useRef<HTMLDivElement>(null)
  const report = useRef<HTMLDivElement>(null)
  const { shown, take, choose, run, pass } = useShow(root, hill)
  const { thesis, ran, hand, press, runs, turn, year } = shown
  const name = useId()

  const test = () => {
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    // The hill comes into view with its report, if it is not there.
    const below = report.current!.getBoundingClientRect().bottom + 16 - window.innerHeight
    if (below > 64) window.scrollBy({ top: Math.min(hill.current!.getBoundingClientRect().top - 72, below), behavior: calm ? 'auto' : 'smooth' })
    run(calm)
  }
  const toggle = (stock: Stock) => {
    const stocks = STOCKS.filter((each) => (each === stock) !== thesis.stocks.includes(each))
    if (stocks.length) choose({ stocks })
  }
  /** A word of the sentence that can be changed: it leads to its row of choices. */
  const word = (row: 'stocks' | 'models' | 'days' | 'sure', says: string, then = '') => (
    <span>
      <button
        type="button"
        onClick={() => {
          take()
          const place = root.current!.querySelector(`[data-at="${row}"]`)!
          place.querySelector<HTMLElement>('button[aria-pressed="true"], input:checked, [aria-checked="true"]')?.focus()
          place.animate({ outlineColor: ['var(--accent)', 'var(--accent)', 'transparent'] }, 1200)
        }}
      >{says}</button>{then}
    </span>
  )

  return (
    <section ref={root} className={styles.section} aria-labelledby={id}>
      <div className={`${edge.edge} ${styles.board}`}>
        <h2 id={id}>Test your own idea</h2>

        <div className={styles.window}>
          <BrowserWindow address="/lab/new" width={1352} height={600} fit="shrink" alt="A new thesis: the stocks, a model, how far ahead it looks and how sure it has to be">
            <div className={styles.page}>
              <p className={styles.sentence}>
                Will {word('stocks', `my ${count(thesis.stocks)}`)} beat SPY over {word('days', `${thesis.days} trading days`, ',')} after costs? A {word('models', MODELS.find(({ key }) => key === thesis.model)!.says)} model reads momentum, volatility and liquidity, and goes in at {word('sure', `${thesis.sure}% sure`, '.')}
              </p>
              <div className={styles.stocks} role="group" aria-label="My stocks" data-at="stocks">
                <p>My stocks <span>{thesis.stocks.length} chosen</span></p>
                <ul>
                  {STOCKS.map((stock) => {
                    const chosen = thesis.stocks.includes(stock)
                    return <li key={stock}><button type="button" aria-pressed={chosen} aria-disabled={(chosen && thesis.stocks.length === 1) || undefined} data-at={stock} onClick={() => toggle(stock)}>{stock}</button></li>
                  })}
                </ul>
              </div>
              <fieldset className={styles.models} data-at="models">
                <legend>Model</legend>
                {MODELS.map((model) => (
                  <label key={model.key} data-at={model.key === LAST.model ? 'model' : undefined}>
                    <input type="radio" name={name} checked={model.key === thesis.model} onChange={() => choose({ model: model.key })} />
                    {model.name}
                  </label>
                ))}
              </fieldset>
              <div className={styles.days} data-at="days">
                <p aria-hidden="true">Days ahead</p>
                <SegmentedControl options={DAYS} value={thesis.days} onChange={(days: Thesis['days']) => { if (days !== thesis.days) choose({ days }) }} ariaLabel="Trading days ahead" fill />
              </div>
              <div className={styles.sure} data-at="sure">
                <p aria-hidden="true">At least this sure</p>
                <SegmentedControl options={SURES} optionDetails={sures} value={thesis.sure} onChange={(sure: Thesis['sure']) => { if (sure !== thesis.sure) choose({ sure }) }} ariaLabel="Goes in when at least this sure" fill />
              </div>
              <div className={styles.run}>
                <button type="button" className={buttonClass()} data-at="run" data-pressed={hand === 'run' ? '' : undefined} onClick={test}>Run test</button>
                <span>Past prices. Not a forecast.</span>
              </div>
            </div>
          </BrowserWindow>
          <Link href="/lab/new" prefetch={false} className={buttonClass({ variant: 'secondary' })}>Write yours</Link>
          <i key={turn} className={styles.lead} data-runs={runs} />
          <Pointer hand={hand} press={press} />
        </div>

        <div ref={hill} className={styles.hill}>
          <div className={styles.ground}>
            <Themed file="front-c-idea-wide" width={1920} height={1040} className={`${styles.plate} ${styles.wide}`} alt={HILL} />
            <Themed file="front-c-idea-tall" narrow="front-c-idea-phone" width={1050} height={870} className={`${styles.plate} ${styles.tall}`} alt={HILL} />
            <Loop runs={runs} turn={turn} ran={ran} />
          </div>
          <Years key={turn} runs={runs} ran={ran} pass={pass} />
          <p className={styles.year} data-wait={year && runs === 'goes' ? undefined : ''}>Year {Math.max(year, 1)} of 10</p>
        </div>

        <div ref={report} className={styles.report} style={{ '--home': HOME } as CSSProperties}><Report {...shown} /></div>
      </div>
      <Caption place="The Tehachapi Loop, California" data={<>U.S. Geological Survey, {osm}</>} short={<>Tehachapi Loop. Data: USGS, {osmShort}</>} id="tehachapi-loop" of="the Tehachapi Loop" />
    </section>
  )
}

/** The arrow of whoever is making the model. It goes to what it presses and is gone when the test runs. A finger leaves no arrow: there a ring opens round what is pressed. */
function Pointer({ hand, press }: { hand: string | null; press: string | null }) {
  const ref = useRef<SVGSVGElement>(null)
  const [at, move] = useState<{ x: number; y: number } | null>(null)
  useEffect(() => {
    const frame = ref.current?.parentElement
    const goal = hand && frame?.querySelector(`[data-at="${hand}"]`)
    if (!frame || !goal) return
    const a = frame.getBoundingClientRect(), b = goal.getBoundingClientRect()
    const row = hand === 'days' || hand === 'sure'
    const turn = requestAnimationFrame(() => move({ x: b.left - a.left + b.width * (row ? 0.54 : 0.72), y: b.top - a.top + (row ? b.height - 16 : b.height * 0.62) }))
    return () => cancelAnimationFrame(turn)
  }, [hand])
  useEffect(() => {
    if (!press || !window.matchMedia('(pointer: coarse)').matches) return
    const at = ref.current?.parentElement?.querySelector(`[data-at="${press}"]`)
    ;(at?.querySelector('[data-active="true"]') ?? at)?.animate({ outline: ['2px solid var(--accent)', '2px solid var(--accent)', '2px solid transparent'], outlineOffset: ['0px', '4px', '6px'] }, { duration: 420, easing: 'ease-out' })
  }, [press])
  return (
    <svg ref={ref} className={styles.pointer} data-on={hand && at ? '' : undefined} viewBox="0 0 18 22" width="18" height="22" aria-hidden="true" style={at ? { transform: `translate(${at.x}px, ${at.y}px)` } : undefined}>
      <path d="M1.5 1.5v15.6l4.1-3.6 2.6 6 3-1.3-2.6-5.9h5.6z" />
    </svg>
  )
}

/**
 * What came of it, in the words of the lab's report: beside the benchmark, after costs, and marked as an example. The box
 * and what was chosen stand there from the beginning; the line brings the rest.
 */
function Report({ thesis, ran, runs, turn, asked }: Shown) {
  const there = runs === 'there'
  const { mean, ahead, worst, path } = runOf(ran)
  const { behind, level, high, name } = chartOf(path)
  const fact = (says: string) => (there ? says : <span role="img" aria-label="Not run yet" />)
  return (
    <>
      <h3>This run <span data-wait={there ? undefined : ''}>Example</span></h3>
      <p className={styles.of}>{count(thesis.stocks)} · <span>{MODELS.find(({ key }) => key === thesis.model)!.name}</span> · {thesis.days} days · {thesis.sure}%</p>
      <dl aria-live={asked ? 'polite' : undefined} aria-busy={asked ? !there : undefined}>
        <div><dt>A year, after costs</dt><dd>{fact(mean ? `${Math.abs(mean).toFixed(1)} pts ${mean < 0 ? 'behind' : 'ahead of'} SPY` : 'Level with SPY')}</dd></div>
        <div><dt>Years ahead</dt><dd>{fact(`${ahead} of 10`)}</dd></div>
        <div><dt>Worst fall</dt><dd>{fact(`−${worst}%`)}</dd></div>
      </dl>
      <div className={styles.chart} style={{ '--at-level': level / HIGH, '--at-name': name / HIGH } as CSSProperties} aria-hidden="true">
        <p>Points ahead of SPY</p>
        <i className={styles.enters} />
        <svg viewBox={`0 0 ${path.length - 1} ${HIGH}`} preserveAspectRatio="none" fill="none">
          <path className={styles.flat} d={`M0 ${level.toFixed(1)}H${path.length - 1}`} />
        </svg>
        <span className={styles.spy}>SPY</span>
        {there ? (
          <div key={turn} className={styles.result} data-comes={turn ? '' : undefined}>
            <i className={styles.enters} />
            <svg viewBox={`0 0 ${path.length - 1} ${HIGH}`} preserveAspectRatio="none" fill="none">
              <path className={styles.curve} d={`M${path.map((value, month) => `${month} ${high(value).toFixed(1)}`).join('L')}`} />
            </svg>
            <span className={styles.mine} data-under={behind ? '' : undefined}>This run</span>
          </div>
        ) : null}
      </div>
    </>
  )
}
