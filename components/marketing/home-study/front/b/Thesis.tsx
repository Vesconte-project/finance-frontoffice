'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { Search } from 'lucide-react'
import SourcesLink from '../../next/sources/SourcesLink'
import type { Place } from '../../next/cities/city'
import { NEW_YORK } from '../../next/cities/new-york'
import Credit from '../../one/Credit'
import { Stop, useStop } from './Journey'
import Plate from './Plate'
import { WORDS } from './said'
import { FIRST, PARTS, stocks, type Slot } from './sentence'
import styles from './Thesis.module.css'
import Words from './Words'

/** The six the page chooses itself, one after another, as a reader would. */
const CHOSEN = ['PFE', 'VZ', 'EL', 'BLK', 'JPM', 'TRV']
const STEP = 520
/** Where the words stand there are no names on the wide map. */
const WIDE = NEW_YORK.desk.filter(({ y }) => y < 600)
const NAME_OF = new Map(NEW_YORK.desk.map(({ symbol, name }) => [symbol, name]))
const MOST = 100

/** What the search in the page finds: the companies of the map, by code or by name. */
const find = (text: string, chosen: readonly string[]) => {
  const looked = text.trim().toLowerCase()
  return looked ? NEW_YORK.desk.filter(({ symbol, name }) => !chosen.includes(symbol) && (symbol.toLowerCase().startsWith(looked) || name.toLowerCase().includes(looked))).slice(0, 3) : []
}

/** The city is the list to choose from: a name that is pressed goes into the thesis, and its sentence changes. */
export default function Thesis({ at, next }: { at: number; next?: number }) {
  const { state, play, still, go } = useStop(at)
  const [chosen, setChosen] = useState<readonly string[]>(CHOSEN)
  const touched = useRef(false)

  useEffect(() => {
    if (touched.current) return
    if (!play || still) {
      const timer = window.setTimeout(() => setChosen(still ? CHOSEN : []), 0)
      return () => window.clearTimeout(timer)
    }
    let count = 0
    const timer = window.setInterval(() => {
      count += 1
      if (touched.current || count > CHOSEN.length) return window.clearInterval(timer)
      setChosen(CHOSEN.slice(0, count))
    }, STEP)
    return () => window.clearInterval(timer)
  }, [play, still])

  const toggle = (symbol: string) => {
    touched.current = true
    setChosen((was) => (was.includes(symbol) ? was.filter((other) => other !== symbol) : [...was, symbol]))
  }

  return (
    <Stop
      at={at}
      address="/lab/new"
      label="A new thesis"
      title="front-b-thesis"
      words={<Words id="front-b-thesis" {...WORDS.thesis} title={<>Make your <br />own model</>} narrow />}
      credit={<Credit short={<>Manhattan. Data: New York City, USGS, Census. <SourcesLink id="new-york" of="Manhattan" /></>}>Manhattan. Data: City of New York, USGS, Census Bureau. <SourcesLink id="new-york" of="Manhattan" /></Credit>}
      place={(
        <div className={styles.ground}>
          <Plate file="next-city-new-york" wide="desk" narrow="phone" until="(max-width: 959px), (max-aspect-ratio: 1/1)" size={[1920, 856]} className={styles.plate} />
          <Names cut="desk" names={WIDE} chosen={chosen} onPress={toggle} here={state === 'open'} />
          <Names cut="phone" names={NEW_YORK.phone} chosen={chosen} onPress={toggle} here={state === 'open'} />
        </div>
      )}
    >
      <ThesisPage chosen={chosen} onToggle={toggle} onRun={next === undefined ? undefined : () => go(next)} />
    </Stop>
  )
}

function Names({ cut, names, chosen, onPress, here }: { cut: 'desk' | 'phone'; names: readonly Place[]; chosen: readonly string[]; onPress: (symbol: string) => void; here: boolean }) {
  /** One of them is reached with the tab key, the others from it with the arrows. */
  const [reached, setReached] = useState(names[0].symbol)
  const ref = useRef<HTMLDivElement>(null)
  const key = (event: React.KeyboardEvent) => {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key]
    if (!step) return
    event.preventDefault()
    const to = (names.findIndex(({ symbol }) => symbol === reached) + step + names.length) % names.length
    setReached(names[to].symbol)
    ref.current?.querySelectorAll('button')[to].focus()
  }
  const [width, height] = cut === 'desk' ? [1440, 856] : [390, 700]
  const square = cut === 'desk' ? 5.4 : 4.6
  /** Its name would reach the edge of a smaller screen, or the window. */
  const far = ({ name, x, end }: Place) => (cut === 'desk' && (end ? x - name.length * 8 < 245 : x + name.length * 8 > 818) ? '' : undefined)
  return (
    <div ref={ref} className={`${styles.names} ${styles[cut]}`} role="group" aria-label="Stocks on the map. Arrow keys move between them." onKeyDown={key} data-here={here ? '' : undefined}>
      <svg viewBox={`0 0 ${width} ${height}`} fill="none" aria-hidden="true">
        {names.map((place) => <path key={place.symbol} className={styles.cut} data-far={far(place)} d={`M${place.tie.map((point) => point.join(' ')).join('L')}`} />)}
        {names.map((place) => {
          const { symbol, tie } = place
          const [east, south] = tie[tie.length - 1]
          return (
            <g key={symbol} className={styles.tie} data-far={far(place)} data-on={chosen.includes(symbol) ? '' : undefined}>
              <path d={`M${tie.map((point) => point.join(' ')).join('L')}`} />
              <rect x={east - square / 2} y={south - square / 2} width={square} height={square} />
            </g>
          )
        })}
      </svg>
      {names.map((place) => {
        const { symbol, name, x, y, end } = place
        return (
          <button
            key={symbol}
            type="button"
            tabIndex={symbol === reached ? 0 : -1}
            aria-pressed={chosen.includes(symbol)}
            data-end={end ? '' : undefined}
            data-far={far(place)}
            style={{ '--x': x, '--y': y } as React.CSSProperties}
            onFocus={() => setReached(symbol)}
            onClick={() => onPress(symbol)}
          >
            {name}
          </button>
        )
      })}
    </div>
  )
}

/** The thesis page as the site has it: the sentence, what the part in hand may be, and the way to the test. */
function ThesisPage({ chosen, onToggle, onRun }: { chosen: readonly string[]; onToggle: (symbol: string) => void; onRun?: () => void }) {
  const [parts, setParts] = useState(FIRST)
  const [open, setOpen] = useState<Slot | 'stocks'>('stocks')
  const [text, setText] = useState('')
  const panel = useId()
  const found = find(text, chosen)
  const add = (symbol: string) => {
    setText('')
    onToggle(symbol)
  }
  const said = (slot: Slot) => PARTS[slot].options.find(({ key }) => key === parts[slot])!.says
  // A part of the sentence breaks over the line like the rest of it, which a <button> cannot.
  const phrase = (slot: Slot | 'stocks') => (
    <span
      role="button"
      tabIndex={0}
      className={styles.phrase}
      data-long={slot === 'features' ? '' : undefined}
      aria-expanded={open === slot}
      aria-controls={panel}
      onClick={() => setOpen(slot)}
      onKeyDown={(event) => {
        if (event.key !== 'Enter' && event.key !== ' ') return
        event.preventDefault()
        setOpen(slot)
      }}
    >
      {slot === 'stocks' ? stocks(chosen) : said(slot)}
    </span>
  )
  const compared = parts.does === 'beat' || parts.does === 'fall'
  return (
    <div className={styles.page}>
      <p className={styles.crumbs}>Model Lab <i>/</i> <span>New thesis</span></p>
      <div className={styles.sentence}>
        <p>
          Will {phrase('stocks')} {phrase('does')}{compared ? <> {phrase('benchmark')}</> : null} over {phrase('days')}? A {phrase('model')} model reads {phrase('features')} features, buys at {phrase('sure')} and pays {phrase('costs')}.
        </p>
      </div>
      <div id={panel} className={styles.panel} role="group" aria-label={open === 'stocks' ? 'Which stocks' : PARTS[open].title}>
        <h3>{open === 'stocks' ? 'Which stocks' : PARTS[open].title}{open === 'stocks' ? <span>{chosen.length} of {MOST}</span> : null}</h3>
        {open === 'stocks' ? (
          <>
            <form className={styles.search} onSubmit={(event) => { event.preventDefault(); if (found[0]) add(found[0].symbol) }}>
              <Search size={16} strokeWidth={1.75} aria-hidden="true" />
              <input value={text} onChange={(event) => setText(event.target.value)} placeholder="Add a stock" aria-label="Add a stock" autoComplete="off" spellCheck={false} />
              {found.map(({ symbol }) => <button key={symbol} type="button" onClick={() => add(symbol)} aria-label={`Add ${NAME_OF.get(symbol)}`}>{symbol}</button>)}
            </form>
            <ul className={styles.chips}>
              {chosen.map((symbol) => (
                <li key={symbol}>
                  <button type="button" onClick={() => onToggle(symbol)} aria-label={`Remove ${NAME_OF.get(symbol) ?? symbol}`}><b>{symbol}</b><span>{NAME_OF.get(symbol)}</span><i aria-hidden="true">×</i></button>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <ul className={styles.options}>
            {PARTS[open].options.map(({ key, name, hint }) => (
              <li key={key}>
                <button type="button" aria-pressed={parts[open] === key} onClick={() => setParts((was) => ({ ...was, [open]: key }))}><b>{name}</b><span>{hint}</span></button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className={styles.run}>
        <p><b>{chosen.length ? 'Ready to run' : 'Add a stock'}</b><span>Past prices. Not a forecast.</span></p>
        <button type="button" onClick={onRun} disabled={!chosen.length}>Run test</button>
      </div>
    </div>
  )
}
