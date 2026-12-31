'use client'

import { useCallback, useEffect, useState, type KeyboardEvent } from 'react'
import { useRouter } from 'next/navigation'
import { Pause, Play } from 'lucide-react'
import ChartContainer from '@/components/charts/ChartContainer'
import ChartTable from '@/components/charts/ChartTable'
import DateSlider from '@/components/charts/DateSlider'
import { Reading, useDismiss, useFirstTap } from '@/components/charts/chartKit'
import { ChoiceControl, ChoiceRow } from '@/components/instruments/Choice'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import MissingValue from '@/components/ui/MissingValue'
import { reachOf, spreadBubbles, type Bubble } from '@/lib/instruments/bubbles'
import { stepOf, type CountryBubble, type CountryMapView } from '@/lib/instruments/country'
import { formatInstrumentDate, formatInstrumentValue, formatSignedInstrumentValue } from '@/lib/instruments/format'
import { ACROSS_RATES } from '@/lib/instruments/rate-sources'
import styles from './Country.module.css'

/**
 * Every country as a bubble near its place on the globe: its size and its colour are the
 * reader's choice, and a slider takes both through the years where there is more than one. One whose colour
 * does not count what the others' does has a broken edge (`marks`). A phone packs the same bubbles
 * by region. The nearest bubble reads on hover; a second tap or Enter opens its page.
 *
 * Usage: `<CountryMap view={view} />`
 */
export default function CountryMap({ view, title, opens = view.shades[0].key, marks }: {
  view: CountryMapView
  /** What the map is of, where it is not named by its sizes. */
  title?: string
  /** The colour shown first. */
  opens?: string
  /** What a broken edge says: "With dividends". */
  marks?: string
}) {
  const router = useRouter()
  const [size, setSize] = useState(view.sizes[0].key)
  const [shade, setShade] = useState(opens)
  const [year, setYear] = useState(view.years.length - 1)
  const [playing, setPlaying] = useState(false)
  const [active, setActive] = useState<string | null>(null)
  const [stop, setStop] = useState(view.bubbles[0]?.key), tap = useFirstTap(active)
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

  const colour = view.shades.find((item) => item.key === shade)!, measure = view.sizes.find((item) => item.key === size)!
  const shadeText = (value: number) => (colour.signed ? formatSignedInstrumentValue(value, colour.unit) : formatInstrumentValue(value, colour.unit))
  const sizeOf = (bubble: CountryBubble) => bubble.sizes[size][year], sizeText = (value: number) => formatInstrumentValue(value, measure.unit)
  /** Why one has no colour. */
  const whyOf = (bubble: CountryBubble) => bubble.missing?.[shade] ?? 'Not traded', described = view.bubbles.some(({ says }) => says)
  /** Said in the key: an empty ball is none of the colours. */
  const bare = [...new Set(view.bubbles.flatMap((bubble) => (bubble.shades[shade][year] === null && bubble.missing ? [whyOf(bubble)] : [])))]
  /** What the colour of one is: its change can start before the others' do. */
  const nameOf = ({ late }: CountryBubble) => (late?.[shade] ? `Change ${late[shade]}` : colour.name)
  const across = (bubble: CountryBubble) => bubble.acrossRates?.includes(shade) ?? false
  const spoken = (bubble: CountryBubble) => {
    const large = sizeOf(bubble), value = bubble.shades[shade][year]
    return `${bubble.name}: ${measure.label} ${large === null ? 'not known' : sizeText(large)}, ${nameOf(bubble)} ${value === null ? whyOf(bubble).toLowerCase() : shadeText(value)}${across(bubble) ? `, ${ACROSS_RATES}` : ''}${bubble.says ? `, ${bubble.says}` : ''}${bubble.date ? `, to ${formatInstrumentDate(bubble.date)}` : ''}`
  }
  const onKeyDown = (event: KeyboardEvent) => {
    const at = view.bubbles.findIndex((bubble) => bubble.key === (active ?? stop))
    if (event.key === 'Escape') return clear()
    const next = { ArrowRight: at + 1, ArrowDown: at + 1, ArrowLeft: at - 1, ArrowUp: at - 1, Home: 0, End: view.bubbles.length - 1 }[event.key]
    if (next === undefined) return
    event.preventDefault()
    const key = view.bubbles[Math.max(0, Math.min(view.bubbles.length - 1, next))].key
    ref.current?.querySelector<SVGElement>(`[data-country="${key}"]`)?.focus()
  }
  return (
    <InstrumentPanel
      title={title ?? `Countries by ${measure.label.toLowerCase()}`}
      meta={title ? undefined : `${sizeText(measure.totals[year])} in all`}
      note={`${colour.note}. ${title ? `Sizes by ${measure.label.toLowerCase()}, ${measure.unit.kind === 'count' ? 'people' : 'currency' in measure.unit ? measure.unit.currency : ''}` : `Sizes in ${measure.unit.kind === 'count' ? 'people' : 'currency' in measure.unit ? measure.unit.currency : ''}`}.`}
    >
      <ChoiceRow>
        <ChoiceControl label="Size" options={view.sizes} value={size} onChange={setSize} />
        <ChoiceControl label="Colour" options={view.shades} value={shade} onChange={setShade} />
      </ChoiceRow>
      <div ref={ref} className={styles.map} role="group" aria-label="Countries" onKeyDown={onKeyDown} onPointerLeave={(event) => { if (event.pointerType === 'mouse') clear() }} data-swipe-ignore="">
        <ChartContainer className={styles.mapFrame} loadingText="">
          {({ width, height }) => {
            const narrow = width < 640
            const box = narrow ? regionBoxes(view, size, year, width, height) : null
            // One scale for every year, so a market that grew is seen to grow.
            const scale = Math.sqrt(((narrow ? 0.4 : 0.3) * width * height) / Math.PI / measure.most)
            const radius = (bubble: CountryBubble) => Math.max(narrow ? 5 : 6, Math.sqrt(sizeOf(bubble) ?? 0) * scale)
            const placed: Bubble[] = box
              ? box.flatMap((region) => {
                const inside = view.bubbles.filter((bubble) => bubble.region === region.name)
                return spreadBubbles(inside.map((bubble, index) => ({ key: bubble.key, r: Math.max(FINGER, radius(bubble)), x: width / 2 + Math.cos(index * 2.4) * (12 + index * 9), y: region.height / 2 + Math.sin(index * 2.4) * 14 })), width, region.height).map((bubble) => ({ ...bubble, y: bubble.y + region.y }))
              })
              : spreadBubbles(view.bubbles.map((bubble) => ({ key: bubble.key, r: radius(bubble), x: ((bubble.longitude + 128) / 312) * width, y: ((66 - bubble.latitude) / 112) * height })), width, height)
            const lit = placed.find((bubble) => bubble.key === active), read = view.bubbles.find((bubble) => bubble.key === active)
            return (
              <>
                <svg width={width} height={height}>
                  {box?.map((region) => <text key={region.name} x={0} y={region.y - 6} className={styles.regionName}>{region.name}</text>)}
                  {view.bubbles.map((bubble) => {
                    const at = placed.find((item) => item.key === bubble.key)!, { x, y } = at, r = radius(bubble), reach = reachOf(at, placed)
                    const value = bubble.shades[shade][year], named = bubble.name.length * 6.6 < r * 2 - 8, coded = r >= 15
                    return (
                      <g
                        key={bubble.key}
                        className={styles.bubble}
                        style={{ transform: `translate(${x}px, ${y}px)`, cursor: bubble.href ? 'pointer' : undefined }}
                        data-step={stepOf(colour.steps, value)}
                        data-on={active === bubble.key ? '' : undefined}
                        data-marked={bubble.marked || undefined}
                        data-country={bubble.key}
                        role={bubble.href ? 'link' : 'img'}
                        aria-label={spoken(bubble)}
                        tabIndex={stop === bubble.key ? 0 : -1}
                        onPointerEnter={(event) => { if (event.pointerType === 'mouse') setActive(bubble.key) }}
                        onPointerDown={(event) => tap.press(event, bubble.key)}
                        onPointerCancel={tap.cancel}
                        onFocus={() => { setStop(bubble.key); if (!tap.pressing()) setActive(bubble.key) }}
                        onClick={() => { if (!tap.reads(bubble.key) && active === bubble.key && bubble.href) router.push(bubble.href); else setActive(bubble.key) }}
                        onKeyDown={(event) => { if (event.key === 'Enter' && bubble.href) router.push(bubble.href) }}
                      >
                        <circle r={r} />
                        {reach > r ? <circle r={reach} style={{ fill: 'transparent', stroke: 'none' }} aria-hidden="true" /> : null}
                        {named || coded ? <text textAnchor="middle" y={r >= 28 ? -1 : 4}>{named ? bubble.name : bubble.code}</text> : null}
                        {r >= 28 && value !== null ? <text textAnchor="middle" y={14} className={styles.figure}>{shadeText(value)}</text> : null}
                      </g>
                    )
                  })}
                </svg>
                {lit && read ? (
                  <Reading
                    at={{ x: lit.x, y: lit.y - radius(read) }}
                    bounds={{ width, height }}
                    title={read.name}
                    rows={[
                      { key: 's', label: measure.label, value: sizeOf(read) === null ? 'Not known' : sizeText(sizeOf(read)!) },
                      { key: 'c', label: nameOf(read), value: read.shades[shade][year] === null ? whyOf(read) : shadeText(read.shades[shade][year]!) },
                      ...(across(read) ? [{ key: 'r', label: 'Exchange rates', value: 'From two sources' }] : []),
                      ...(read.says ? [{ key: 'm', label: 'Market', value: read.says }] : []),
                      ...(read.date ? [{ key: 'd', label: 'Until', value: formatInstrumentDate(read.date) }] : []),
                    ]}
                  />
                ) : null}
              </>
            )
          }}
        </ChartContainer>
      </div>
      <ul className={styles.key} aria-label="Colours">
        {colour.steps.map(([, step, label]) => <li key={step}><i className={styles.bubble} data-step={step} aria-hidden="true" />{label}</li>)}
        {bare.length ? <li><i className={styles.bubble} data-step="missing" aria-hidden="true" />{bare.join(', ')}</li> : null}
        {marks && view.bubbles.some(({ marked }) => marked) ? <li><i data-marked="" aria-hidden="true" />{marks}</li> : null}
      </ul>
      {view.years.length > 1 ? <div className={styles.play}>
        <button type="button" className={styles.playButton} aria-label={playing ? 'Pause' : 'Play the years'} onClick={() => { if (!playing && year === last) setYear(0); setPlaying(!playing) }}>
          {playing ? <Pause size={18} aria-hidden="true" /> : <Play size={18} aria-hidden="true" />}
        </button>
        <DateSlider dates={view.years} date={view.years[year]} onChange={(date) => { setPlaying(false); setYear(view.years.indexOf(date)) }} label="Year" />
      </div> : null}
      <ChartTable
        caption={`Countries, ${formatInstrumentDate(view.years[year])}`}
        head={['Country', measure.label, colour.name, ...(described ? ['Market'] : [])]}
        rows={() => [...view.bubbles].sort((a, b) => (sizeOf(b) ?? -1) - (sizeOf(a) ?? -1)).map((bubble) => {
          const large = sizeOf(bubble), value = bubble.shades[shade][year]
          return { key: bubble.key, cells: [bubble.name, large === null ? <MissingValue key="s" reason="Not known" /> : sizeText(large), value === null ? <MissingValue key="m" reason={whyOf(bubble)} /> : [shadeText(value), bubble.late?.[shade], across(bubble) && ACROSS_RATES].filter(Boolean).join(', '), ...(described ? [[bubble.says, bubble.date && `to ${formatInstrumentDate(bubble.date)}`].filter(Boolean).join(', ')] : [])] }
        })}
      />
    </InstrumentPanel>
  )
}

/** The least room a ball takes on a phone, from its middle: what a finger can find. */
const FINGER = 12

/** A phone's four regions one under the other, each as tall as what it holds needs. */
function regionBoxes(view: CountryMapView, size: string, year: number, width: number, height: number) {
  const head = 24, free = height - head * view.regions.length
  const need = view.regions.map((region) => {
    const inside = view.bubbles.filter((bubble) => bubble.region === region)
    return Math.sqrt(inside.reduce((sum, bubble) => sum + (bubble.sizes[size][year] ?? 0), 0)) * 1 + Math.sqrt(view.bubbles.reduce((sum, bubble) => sum + (bubble.sizes[size][year] ?? 0), 0)) * 0.22
  })
  const all = need.reduce((sum, item) => sum + item, 0)
  let y = 0
  return view.regions.map((name, index) => {
    const tall = (need[index] / all) * free, box = { name, y: y + head, height: tall, width }
    y += head + tall
    return box
  })
}
