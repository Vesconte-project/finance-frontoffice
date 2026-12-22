'use client'

import { useCallback, useEffect, useState, type KeyboardEvent } from 'react'
import { useRouter } from 'next/navigation'
import { Pause, Play } from 'lucide-react'
import ChartContainer from '@/components/charts/ChartContainer'
import ChartTable from '@/components/charts/ChartTable'
import DateSlider from '@/components/charts/DateSlider'
import { Reading, useDismiss } from '@/components/charts/chartKit'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import MissingValue from '@/components/ui/MissingValue'
import SegmentedControl from '@/components/ui/SegmentedControl'
import { spreadBubbles, type Bubble } from '@/lib/instruments/bubbles'
import type { CountriesView, CountryBubble } from '@/lib/instruments/country'
import { formatInstrumentDate, formatInstrumentValue, formatSignedInstrumentValue } from '@/lib/instruments/format'
import type { InstrumentUnit } from '@/lib/instruments/view'
import styles from './Country.module.css'

const PERCENT = { kind: 'percent' } as const, POINTS = { kind: 'points', decimals: 1 } as const
const SIZES = { value: { label: 'Market', unit: { kind: 'money-compact', currency: 'USD' } }, output: { label: 'Output', unit: { kind: 'money-compact', currency: 'USD' } }, people: { label: 'People', unit: { kind: 'count' } } } as const satisfies Record<string, { label: string; unit: InstrumentUnit }>
/** Each colour's steps by their upper ends, and the words the key writes beside them. */
const SHADES = {
  year: { label: 'Return', unit: PERCENT, signed: true, steps: [[-15, '-2', 'Below −15%'], [0, '-1', '−15% to 0%'], [15, '1', '0% to 15%'], [30, '2', '15% to 30%'], [Infinity, '3', 'Above 30%']] },
  inflation: { label: 'Inflation', unit: PERCENT, signed: false, steps: [[1, 'a1', 'Below 1%'], [3, 'a2', '1% to 3%'], [6, 'a3', '3% to 6%'], [Infinity, 'a4', 'Above 6%']] },
  real: { label: 'Real yield', unit: POINTS, signed: true, steps: [[0, 'a1', 'Below 0'], [1, 'a2', '0 to 1'], [3, 'a3', '1 to 3'], [Infinity, 'a4', 'Above 3 points']] },
} as const
type SizeKey = keyof typeof SIZES
type ShadeKey = keyof typeof SHADES
const NOTES: Record<ShadeKey, string> = { year: 'Return in the year', inflation: 'Prices over 12 months', real: '10-year yield less inflation' }

/**
 * Every country as a bubble near its place on the globe: its size and its colour are the
 * reader's choice, and a slider takes both through the years. A phone packs the same bubbles
 * by region. The nearest bubble reads on hover; a second tap or Enter opens its page.
 *
 * Usage: `<CountryMap view={view} currency="USD" />`
 */
export default function CountryMap({ view, currency }: { view: CountriesView; currency: string }) {
  const router = useRouter()
  const [size, setSize] = useState<SizeKey>('value')
  const [shade, setShade] = useState<ShadeKey>('year')
  const [year, setYear] = useState(view.years.length - 1)
  const [playing, setPlaying] = useState(false)
  const [active, setActive] = useState<string | null>(null)
  const [stop, setStop] = useState(view.bubbles[0]?.key)
  const clear = useCallback(() => setActive(null), [])
  const ref = useDismiss<HTMLDivElement>(active !== null, clear)
  const last = view.years.length - 1
  useEffect(() => {
    if (!playing) return
    const timer = setTimeout(() => {
      setYear(Math.min(last, year + 1))
      if (year + 1 >= last) setPlaying(false)
    }, 700)
    return () => clearTimeout(timer)
  }, [playing, year, last])

  const colour = SHADES[shade]
  const shadeText = (value: number) => (colour.signed ? formatSignedInstrumentValue(value, colour.unit) : formatInstrumentValue(value, colour.unit))
  const stepOf = (value: number | null) => (value === null ? 'missing' : colour.steps.find(([to]) => value < to)![1])
  const spoken = (bubble: CountryBubble) => `${bubble.name}: ${SIZES[size].label} ${formatInstrumentValue(bubble.sizes[size][year], SIZES[size].unit)}, ${colour.label} ${bubble.shades[shade][year] === null ? 'not traded' : shadeText(bubble.shades[shade][year]!)}`
  const onKeyDown = (event: KeyboardEvent) => {
    const at = view.bubbles.findIndex((bubble) => bubble.key === (active ?? stop))
    if (event.key === 'Escape') return clear()
    const next = { ArrowRight: at + 1, ArrowDown: at + 1, ArrowLeft: at - 1, ArrowUp: at - 1, Home: 0, End: view.bubbles.length - 1 }[event.key]
    if (next === undefined) return
    event.preventDefault()
    const key = view.bubbles[Math.max(0, Math.min(view.bubbles.length - 1, next))].key
    ref.current?.querySelector<SVGElement>(`[data-country="${key}"]`)?.focus()
  }
  const total = view.bubbles.reduce((sum, bubble) => sum + bubble.sizes[size][year], 0)
  // One scale for every year, so a market that grew is seen to grow.
  const most = Math.max(...view.years.map((_, index) => view.bubbles.reduce((sum, bubble) => sum + bubble.sizes[size][index], 0)))
  return (
    <InstrumentPanel
      title={`Countries by ${SIZES[size].label.toLowerCase()}`}
      meta={`${formatInstrumentValue(total, SIZES[size].unit)} in all`}
      note={`${NOTES[shade]}${shade === 'year' ? `, ${currency}` : ''}. Sizes in ${size === 'people' ? 'people' : 'US$'}.`}
    >
      <div className={styles.controls}>
        <SegmentedControl ariaLabel="Size" options={Object.keys(SIZES) as SizeKey[]} optionDetails={SIZES} value={size} onChange={setSize} />
        <SegmentedControl ariaLabel="Colour" options={Object.keys(SHADES) as ShadeKey[]} optionDetails={SHADES} value={shade} onChange={setShade} />
      </div>
      <div ref={ref} className={styles.map} role="group" aria-label="Countries" onKeyDown={onKeyDown} onPointerLeave={(event) => { if (event.pointerType === 'mouse') clear() }} data-swipe-ignore="">
        <ChartContainer className={styles.mapFrame} loadingText="">
          {({ width, height }) => {
            const narrow = width < 640
            const box = narrow ? regionBoxes(view, size, year, width, height) : null
            const scale = Math.sqrt(((narrow ? 0.4 : 0.3) * width * height) / Math.PI / most)
            const radius = (bubble: CountryBubble) => Math.max(narrow ? 5 : 6, Math.sqrt(bubble.sizes[size][year]) * scale)
            const placed: Bubble[] = box
              ? box.flatMap((region) => {
                const inside = view.bubbles.filter((bubble) => bubble.region === region.name)
                return spreadBubbles(inside.map((bubble, index) => ({ key: bubble.key, r: radius(bubble), x: width / 2 + Math.cos(index * 2.4) * (12 + index * 9), y: region.height / 2 + Math.sin(index * 2.4) * 14 })), width, region.height).map((bubble) => ({ ...bubble, y: bubble.y + region.y }))
              })
              : spreadBubbles(view.bubbles.map((bubble) => ({ key: bubble.key, r: radius(bubble), x: ((bubble.longitude + 128) / 312) * width, y: ((66 - bubble.latitude) / 112) * height })), width, height)
            const lit = placed.find((bubble) => bubble.key === active), read = view.bubbles.find((bubble) => bubble.key === active)
            return (
              <>
                <svg width={width} height={height}>
                  {box?.map((region) => <text key={region.name} x={0} y={region.y - 6} className={styles.regionName}>{region.name}</text>)}
                  {view.bubbles.map((bubble) => {
                    const { x, y, r } = placed.find((item) => item.key === bubble.key)!
                    const value = bubble.shades[shade][year], named = bubble.name.length * 6.6 < r * 2 - 8, coded = r >= 15
                    return (
                      <g
                        key={bubble.key}
                        className={styles.bubble}
                        style={{ transform: `translate(${x}px, ${y}px)`, cursor: bubble.href ? 'pointer' : undefined }}
                        data-step={stepOf(value)}
                        data-on={active === bubble.key ? '' : undefined}
                        data-country={bubble.key}
                        role={bubble.href ? 'link' : 'img'}
                        aria-label={spoken(bubble)}
                        tabIndex={stop === bubble.key ? 0 : -1}
                        onPointerEnter={(event) => { if (event.pointerType === 'mouse') setActive(bubble.key) }}
                        onFocus={() => { setActive(bubble.key); setStop(bubble.key) }}
                        onClick={() => { if (active === bubble.key && bubble.href) router.push(bubble.href); else setActive(bubble.key) }}
                        onKeyDown={(event) => { if (event.key === 'Enter' && bubble.href) router.push(bubble.href) }}
                      >
                        <circle r={r} />
                        {r < 22 ? <circle r={22} style={{ fill: 'transparent', stroke: 'none' }} pointerEvents={narrow ? 'none' : 'auto'} aria-hidden="true" /> : null}
                        {named || coded ? <text textAnchor="middle" y={r >= 28 ? -1 : 4}>{named ? bubble.name : bubble.code}</text> : null}
                        {r >= 28 && value !== null ? <text textAnchor="middle" y={14} className={styles.figure}>{shadeText(value)}</text> : null}
                      </g>
                    )
                  })}
                </svg>
                {lit && read ? (
                  <Reading
                    at={{ x: lit.x, y: lit.y - lit.r }}
                    bounds={{ width, height }}
                    title={read.name}
                    rows={[{ key: 's', label: SIZES[size].label, value: formatInstrumentValue(read.sizes[size][year], SIZES[size].unit) }, { key: 'c', label: colour.label, value: read.shades[shade][year] === null ? 'Not traded' : shadeText(read.shades[shade][year]!) }]}
                  />
                ) : null}
              </>
            )
          }}
        </ChartContainer>
      </div>
      <ul className={styles.key} aria-label="Colours">
        {colour.steps.map(([, step, label]) => <li key={step}><i className={styles.bubble} data-step={step} aria-hidden="true" />{label}</li>)}
      </ul>
      <div className={styles.play}>
        <button type="button" className={styles.playButton} aria-label={playing ? 'Pause' : 'Play the years'} onClick={() => { if (!playing && year === last) setYear(0); setPlaying(!playing) }}>
          {playing ? <Pause size={18} aria-hidden="true" /> : <Play size={18} aria-hidden="true" />}
        </button>
        <DateSlider dates={view.years} date={view.years[year]} onChange={(date) => { setPlaying(false); setYear(view.years.indexOf(date)) }} label="Year to" />
      </div>
      <ChartTable caption={`Countries, ${formatInstrumentDate(view.years[year])}`} head={['Country', SIZES[size].label, colour.label]} rows={() => [...view.bubbles].sort((a, b) => b.sizes[size][year] - a.sizes[size][year]).map((bubble) => ({ key: bubble.key, cells: [bubble.name, formatInstrumentValue(bubble.sizes[size][year], SIZES[size].unit), bubble.shades[shade][year] === null ? <MissingValue key="m" reason="Not traded" /> : shadeText(bubble.shades[shade][year]!)] }))} />
    </InstrumentPanel>
  )
}

/** A phone's four regions one under the other, each as tall as what it holds needs. */
function regionBoxes(view: CountriesView, size: SizeKey, year: number, width: number, height: number) {
  const head = 24, free = height - head * view.regions.length
  const need = view.regions.map((region) => {
    const inside = view.bubbles.filter((bubble) => bubble.region === region)
    return Math.sqrt(inside.reduce((sum, bubble) => sum + bubble.sizes[size][year], 0)) * 1 + Math.sqrt(view.bubbles.reduce((sum, bubble) => sum + bubble.sizes[size][year], 0)) * 0.22
  })
  const all = need.reduce((sum, item) => sum + item, 0)
  let y = 0
  return view.regions.map((name, index) => {
    const tall = (need[index] / all) * free, box = { name, y: y + head, height: tall, width }
    y += head + tall
    return box
  })
}
