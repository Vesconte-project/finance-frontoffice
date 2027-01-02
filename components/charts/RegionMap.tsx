'use client'

import { Fragment, useCallback, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { Reading, useDismiss } from '@/components/charts/chartKit'
import shades from '@/components/charts/PartShades.module.css'
import Button from '@/components/ui/Button'
import LoadingPulse from '@/components/ui/LoadingPulse'
import StatePrompt from '@/components/ui/StatePrompt'
import { centreOf, nextPlace } from '@/lib/instruments/outline-geometry'
import { outlineFile } from '@/lib/instruments/outline-files'
import type { OutlineFile, Outlines } from '@/lib/instruments/outlines'
import { isBelow, type PlaceLevel, type Shade } from '@/lib/instruments/regions'
import { cn } from '@/lib/utils'
import styles from './RegionMap.module.css'

/** One place: `says` is its figure as it is written, or why it has none; `shade` is of `shadesOf`, and one without a figure has none. */
export type MapPlace = { key: string; name: string; says: string; shade?: Shade }

/**
 * A country cut into its regions, each as dark as its value; one under zero is of another colour and has stripes, so that it is told apart
 * without the colour too. The legend has the two ends of each shade. The map says where, and the list beside it has the figures: a press
 * in either chooses the same one. The outlines are read when the map is drawn, and their room is kept from the start.
 *
 * It is one stop of the keyboard, read aloud as a list: the arrow keys go to the nearest place on that side, Home and End to
 * the first and the last of the list, and Enter chooses.
 *
 * `CountryMap` and `PlaceMap` draw a circle at a point of the world. This one draws outlines, so another country is another file of them.
 *
 * Usage: `<RegionMap country="PT" level="nuts3" outlines={outlines} places={places} limits={shadeLimits(view, shades)} ariaLabel="Net arrivals by region" selected={id} onSelect={choose} />`
 */
export default function RegionMap({ country, level, outlines, places, limits, without, ariaLabel, selected, onSelect, unseen }: {
  /** Whose file of outlines it is. */
  country: string
  level: PlaceLevel
  outlines: Outlines
  /** In the order of the list. */
  places: readonly MapPlace[]
  /** The figures of each shade, as they are written, from the lowest. */
  limits: readonly { shade: Shade; says: string }[]
  /** What the places without a figure are, for the legend; without it all have one. */
  without?: string
  ariaLabel: string
  selected: string
  onSelect: (key: string) => void
  /** Only its room and its legend, to keep a place: no outline is asked for or drawn. */
  unseen?: true
}) {
  const [came, setCame] = useState<OutlineFile | 'failed' | null>(null), [turn, setTurn] = useState(0)
  useEffect(() => {
    if (unseen) return
    let here = true
    outlineFile(country).then((file) => { if (here) setCame(file) }, () => { if (here) setCame('failed') })
    return () => { here = false }
  }, [country, turn, unseen])
  return (
    <div className={styles.root}>
      <div className={styles.room} style={{ '--ratio': outlines.size[0] / outlines.size[1] } as React.CSSProperties}>
        {unseen ? null : came === null ? <div className={styles.waits} aria-busy="true"><LoadingPulse label="Loading map" /></div>
          : came === 'failed' ? <div className={styles.waits}><StatePrompt compact id="company.failed" params={{ ticker: 'The map' }} actions={(copy) => <Button size="sm" onClick={() => { setCame(null); setTurn(turn + 1) }} data-analytics-id="regions_map_retry">{copy.primary}</Button>} /></div>
            : <Drawn file={came} level={level} places={places} ariaLabel={ariaLabel} selected={selected} onSelect={onSelect} />}
      </div>
      <ul className={styles.legend} aria-label="Shades">
        {limits.map(({ shade, says }) => <li key={shade}><i className={cn(shades.shade, shades.swatch)} data-shade={shade} aria-hidden="true" />{says}</li>)}
        {without ? <li><i className={cn(shades.shade, shades.swatch)} data-shade="unknown" aria-hidden="true" />{without}</li> : null}
      </ul>
    </div>
  )
}

type Lit = { key: string; x: number; y: number; width: number; height: number }

function Drawn({ file, level, places, ariaLabel, selected, onSelect }: { file: OutlineFile; level: PlaceLevel; places: readonly MapPlace[]; ariaLabel: string; selected: string; onSelect: (key: string) => void }) {
  const id = useId(), paths = file[level]!, [lit, setLit] = useState<Lit | null>(null), [at, setAt] = useState<string | null>(null)
  const clear = useCallback(() => { setLit(null); setAt(null) }, []), ref = useDismiss<HTMLDivElement>(lit !== null, clear), svg = useRef<SVGSVGElement>(null)
  const spots = useMemo(() => new Map(Object.entries(paths).map(([key, path]) => [key, centreOf(path)])), [paths])
  const [left, top, width, height] = file.box, read = places.find(({ key }) => key === lit?.key), optionOf = (key: string) => `${id}-${key}`
  const below = [...new Set(places.flatMap(({ shade }) => (shade && isBelow(shade) ? [shade] : [])))], fillOf = (shade?: Shade) => (shade && !isBelow(shade) ? undefined : { fill: `url(#${id}-${shade ?? 'empty'})` })
  // The one that is read, and then the chosen one, are drawn last, so that no neighbour covers their edge.
  const over = (key: string) => (key === selected ? 2 : key === lit?.key ? 1 : 0), drawn = [...places].sort((a, b) => over(a.key) - over(b.key))
  /** Read by the keyboard: the reading stands at the middle of the place. */
  const go = (key: string) => {
    const spot = spots.get(key), frame = svg.current?.getBoundingClientRect()
    setAt(key)
    if (spot && frame) setLit({ key, x: ((spot.x - left) / width) * frame.width, y: ((spot.y - top) / height) * frame.height, width: frame.width, height: frame.height })
  }
  const press = (event: KeyboardEvent) => {
    const from = at ?? selected
    if (event.key === 'Escape') return clear()
    if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); return onSelect(from) }
    const next = nextPlace(event.key, from, spots, places.map(({ key }) => key))
    if (next === undefined) return
    event.preventDefault()
    go(next)
  }
  /** A press chooses, and the keyboard goes on from there: Enter would else go back to the one it had read. */
  const choose = (key: string) => { setAt(null); onSelect(key) }
  const point = (key: string) => (event: React.PointerEvent) => { const frame = svg.current!.getBoundingClientRect(); setLit({ key, x: event.clientX - frame.left, y: event.clientY - frame.top, width: frame.width, height: frame.height }) }
  return (
    <div ref={ref} className={styles.plot} data-swipe-ignore="">
      <svg
        ref={svg} viewBox={file.box.join(' ')} className={styles.svg} role="listbox" aria-label={ariaLabel} tabIndex={0} aria-activedescendant={optionOf(at ?? selected)}
        onKeyDown={press} onFocus={(event) => { if (event.currentTarget.matches(':focus-visible')) go(selected) }} onBlur={clear} onPointerLeave={() => setLit(null)}
      >
        <defs>{below.map((shade) => <pattern key={shade} id={`${id}-${shade}`} width="12" height="12" patternUnits="userSpaceOnUse"><rect width="12" height="12" className={cn(shades.shade, styles.belowGround)} data-shade={shade} /><rect width="12" height="2.5" className={styles.belowLine} /></pattern>)}<pattern id={`${id}-empty`} width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><rect width="12" height="12" className={styles.emptyGround} /><rect width="12" height="3" className={styles.emptyLine} /></pattern></defs>
        {file.insets.map(({ box: [x, y, wide, tall], name, only }) => {
          const key = only[level]
          return <Fragment key={`${x} ${y}`}><rect className={styles.inset} x={x} y={y} width={wide} height={tall} {...(key ? { onClick: () => choose(key), onPointerMove: point(key), 'data-only': key } : {})} />{name ? <text className={styles.insetName} x={x + 12} y={y + 34} aria-hidden="true">{name}</text> : null}</Fragment>
        })}
        {drawn.map(({ key, name, says, shade }) => (
          <path
            key={key} id={optionOf(key)} d={paths[key]} vectorEffect="non-scaling-stroke" role="option" aria-selected={key === selected} aria-label={`${name}, ${says}`} className={cn(shades.shade, styles.region)}
            data-shade={shade} style={fillOf(shade)} data-place={key} data-lit={lit?.key === key || undefined} onClick={() => choose(key)} onPointerMove={point(key)}
          />
        ))}
      </svg>
      {lit && read ? <Reading at={lit} bounds={lit} title={read.name} rows={[{ key: 'value', value: read.says }]} /> : null}
    </div>
  )
}
