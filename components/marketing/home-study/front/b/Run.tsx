'use client'

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Check } from 'lucide-react'
import SourcesLink from '../../next/sources/SourcesLink'
import { osm } from '../../next/sources/links'
import Credit from '../../one/Credit'
import { Stop, useStop } from './Journey'
import Plate from './Plate'
import { LONG, WAY, YEARS } from './rails'
import { REPORT, RUN, SPY } from './report'
import styles from './Run.module.css'
import { WORDS } from './said'
import Words from './Words'

/** The way round the loop, in milliseconds, and in how many steps it is drawn. */
const ROUND = 4200
const STEPS = 240
/** The site's own words for what a run does, and how much of the way each has behind it when it is over. */
const STAGES = [
  ['Preparing your assets and data', 0.08],
  ['Training on past periods only', 0.44],
  ['Turning predictions into positions', 0.68],
  ['Simulating trades with costs', 0.88],
  ['Checking it holds up', 1],
] as const

/** The run is a train: it goes round the loop through ten years of prices, and where the railway comes to the window the report is there. */
export default function Run({ at, next }: { at: number; next?: number }) {
  const { state, stands, play, still, go } = useStop(at)
  const [done, setDone] = useState(1)
  const [there, setThere] = useState(true)
  /** The year the reader rests on, on the railway or in the report. */
  const [rests, setRests] = useState<number | null>(null)

  useEffect(() => {
    let timer = 0
    if (!play || still) {
      timer = window.setTimeout(() => { setDone(still ? 1 : 0); setThere(still) }, 0)
      return () => window.clearTimeout(timer)
    }
    let frame = 0
    let start = 0
    const ride = (now: number) => {
      start ||= now
      const far = Math.min(1, (now - start) / ROUND)
      setDone(Math.floor(far * STEPS) / STEPS)
      if (far < 1) frame = window.requestAnimationFrame(ride)
      else timer = window.setTimeout(() => setThere(true), 380)
    }
    timer = window.setTimeout(() => { frame = window.requestAnimationFrame(ride) }, 420)
    return () => {
      window.clearTimeout(timer)
      window.cancelAnimationFrame(frame)
    }
  }, [play, still])

  return (
    <Stop
      at={at}
      address={there ? '/lab/runs/report' : '/lab/runs'}
      label={there ? 'The report of a run, an example' : 'A run in progress'}
      title="front-b-run"
      words={<Words id="front-b-run" {...WORDS.run} high />}
      credit={<Credit short={<>Tehachapi Loop. {osm}. <SourcesLink id="tehachapi-loop" of="Tehachapi Loop" /></>}>Tehachapi Loop, California. Data: U.S. Geological Survey, {osm}. <SourcesLink id="tehachapi-loop" of="Tehachapi Loop" /></Credit>}
      place={<Ground done={done} rests={there ? rests : null} onRest={setRests} />}
      front={<Lead here={there && stands && state === 'open'} />}
    >
      <div className={styles.sheets} data-there={there ? '' : undefined}>
        <Progress done={done} away={there} />
        <Report there={there} rests={rests} onRest={setRests} onDaily={next === undefined ? undefined : () => go(next)} />
      </div>
    </Stop>
  )
}

type Rest = { rests: number | null; onRest: (year: number | null) => void }

function Ground({ done, rests, onRest }: Rest & { done: number }) {
  return (
    <div className={styles.ground}>
      <div className={styles.plate} data-rails>
        <Plate file="next-atlas-up" wide="desk" size={[1920, 832]} />
        <svg viewBox="0 0 1920 832" fill="none" aria-hidden="true" style={{ '--long': LONG, '--done': done } as React.CSSProperties}>
          {[styles.bed, styles.rails, styles.between].map((kind) => <path key={kind} className={`${styles.way} ${kind}`} d={WAY} />)}
          {YEARS.map(({ year, x, y, into: [dx, dy], after }, index) => (
            <g key={year} style={{ '--x': dx, '--y': dy } as React.CSSProperties} data-past={done >= after ? '' : undefined} data-rest={rests === index ? '' : undefined} onPointerEnter={() => onRest(index)} onPointerLeave={() => onRest(null)}>
              <rect x={x - 30} y={y - 18} width="60" height="36" />
              <text x={x} y={y} dy=".34em" textAnchor="middle">{year}</text>
            </g>
          ))}
        </svg>
      </div>
    </div>
  )
}

/** Where a way crosses an upright line, in the units of its own drawing. */
function crosses(path: SVGPathElement, x: number, from: number) {
  const long = path.getTotalLength()
  for (let far = from * long; far <= long; far += 2) {
    const point = path.getPointAtLength(far)
    if (point.x >= x) return point.y
  }
  return null
}

/** The railway goes on into the report as the line of the run: this is the piece between the edge of the window and the chart. */
function Lead({ here }: { here: boolean }) {
  const ref = useRef<SVGSVGElement>(null)
  const [way, setWay] = useState('')
  useLayoutEffect(() => {
    const svg = ref.current
    if (!here || !svg) return
    const measure = () => {
      const box = svg.getBoundingClientRect(), stop = svg.closest('section')
      // The place may still be on its last bit of way: what counts is where things are in it.
      const view = stop?.querySelector('[data-place]')?.firstElementChild?.getBoundingClientRect()
      const rails = stop?.querySelector('[data-rails]')?.getBoundingClientRect(), road = stop?.querySelector<SVGPathElement>('[data-rails] svg path')
      const chart = stop?.querySelector('[data-curve]')?.getBoundingClientRect(), frame = stop?.querySelector('[role="group"]')?.getBoundingClientRect()
      if (!view || !rails || !road || !chart || !frame) return
      const unit = rails.width / 1920
      // Beside the loop only: under it the railway goes down behind the page.
      const y = frame.left > box.left + 100 ? crosses(road, (frame.left - rails.left) / unit, 0.7) : null
      if (y === null) return setWay('')
      const from = { x: frame.left - box.left, y: rails.top - view.top + y * unit }
      const to = { x: chart.left - box.left, y: chart.top - box.top + (chart.height * up(1)) / HIGH }
      const middle = (from.x + to.x) / 2
      setWay(`M${from.x.toFixed(1)} ${from.y.toFixed(1)}C${middle.toFixed(1)} ${(from.y - 6).toFixed(1)} ${middle.toFixed(1)} ${to.y.toFixed(1)} ${to.x.toFixed(1)} ${to.y.toFixed(1)}`)
    }
    const timer = window.setTimeout(measure, 0)
    window.addEventListener('resize', measure)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('resize', measure)
    }
  }, [here])
  return <svg ref={ref} className={styles.leads} aria-hidden="true" data-here={here && way ? '' : undefined}><path d={way} /></svg>
}

const THESIS = 'Will my 6 stocks beat SPY over 10 trading days?'

function Progress({ done, away }: { done: number; away: boolean }) {
  const now = STAGES.findIndex(([, until]) => done < until)
  return (
    <div className={styles.progress} inert={away}>
      <h3>Run in progress</h3>
      <p className={styles.thesis}>{THESIS}</p>
      <div className={styles.card}>
        <p className={styles.percent}><b>Progress</b><span>{Math.round(done * 100)}%</span></p>
        <div className={styles.track}><i style={{ transform: `scaleX(${done})` }} /></div>
        <ol>
          {STAGES.map(([name], stage) => {
            const state = now < 0 || stage < now ? 'done' : stage === now && done > 0 ? 'now' : 'later'
            return (
              <li key={name} data-stage={state}>
                <i>{state === 'done' ? <Check size={12} strokeWidth={2.5} aria-hidden="true" /> : null}</i>
                {name}<span>{{ done: 'Done', now: 'In progress', later: 'Not started' }[state]}</span>
              </li>
            )
          })}
        </ol>
      </div>
    </div>
  )
}

const WIDE = 600
const HIGH = 200
/** Where the lines begin: about as high as the railway comes in. */
const FOOT = 172
const TOP = Math.max(...RUN, ...SPY)
const LOW = Math.min(...RUN, ...SPY)
/** On a scale of growth, so that a year of ten percent is as high at the end as at the beginning. */
const up = (value: number) => FOOT - (Math.log(value / LOW) / Math.log(TOP / LOW)) * (FOOT - 4)
const line = (values: readonly number[]) => `M${values.map((value, month) => `${((month / (values.length - 1)) * WIDE).toFixed(1)} ${up(value).toFixed(1)}`).join('L')}`
const RUN_LINE = line(RUN)
const SPY_LINE = line(SPY)

function Report({ there, rests, onRest, onDaily }: Rest & { there: boolean; onDaily?: () => void }) {
  return (
    <div className={styles.report} inert={!there} data-there={there ? '' : undefined}>
      <p className={styles.head}><span>{THESIS}</span><em>Example</em></p>
      <p className={styles.lead}><strong>+{REPORT.ahead} pts</strong> <span>a year ahead of SPY, after costs</span></p>
      <table>
        <thead><tr><td /><th scope="col">This run</th><th scope="col">SPY</th></tr></thead>
        <tbody>
          <tr><th scope="row">Yearly return<span>, after costs</span></th><td>{REPORT.yearly[0]}</td><td>{REPORT.yearly[1]}</td></tr>
          <tr><th scope="row">Worst fall</th><td>{REPORT.worst[0]}</td><td>{REPORT.worst[1]}</td></tr>
          <tr><th scope="row">Years ahead</th><td>{REPORT.years} of {REPORT.of}</td><td>{REPORT.of - REPORT.years} of {REPORT.of}</td></tr>
        </tbody>
      </table>
      <div className={styles.over}>
        <h3>Return over time</h3>
        <p className={styles.key}><span data-line="run">This run{rests === null ? null : <b>{REPORT.each[rests][0]}</b>}</span><span data-line="spy">SPY{rests === null ? null : <b>{REPORT.each[rests][1]}</b>}</span></p>
        <svg data-curve="" viewBox={`0 0 ${WIDE} ${HIGH}`} preserveAspectRatio="none" role="img" aria-label="Ten years: the run and SPY stay close together, and both fall in 2022.">
          {rests === null ? null : <rect className={styles.year} x={(rests * WIDE) / 10} y="0" width={WIDE / 10} height={HIGH} />}
          {Array.from({ length: 9 }, (_, year) => <line key={year} x1={((year + 1) * WIDE) / 10} x2={((year + 1) * WIDE) / 10} y1="0" y2={HIGH} />)}
          <path className={styles.spy} d={SPY_LINE} />
          <path className={styles.run} d={RUN_LINE} />
        </svg>
        <p className={styles.years}>{YEARS.map(({ year }, index) => <span key={year} data-rest={rests === index ? '' : undefined} onPointerEnter={() => onRest(index)} onPointerLeave={() => onRest(null)}>{year}</span>)}</p>
      </div>
      <div className={styles.keep}>
        <p>Past prices. Not a forecast.</p>
        <button type="button" onClick={onDaily}>Run daily</button>
      </div>
    </div>
  )
}
