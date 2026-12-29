'use client'

import Link from 'next/link'
import { useCallback, useId, useMemo, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent } from 'react'
import atlas from '@/components/atlas/RelationshipOrbit.module.css'
import ChartContainer from '@/components/charts/ChartContainer'
import { useDismiss } from '@/components/charts/chartKit'
import ChartFrame, { ChartPlot } from '@/components/stocks/research/ChartFrame'
import ResearchChapter, { ChapterCard, LeadStat } from '@/components/stocks/research/ResearchChapter'
import { labelPosition, plotPercent, type PlotBox } from '@/lib/chart-labels'
import { formatInstrumentValue } from '@/lib/instruments/format'
import { hueOf } from '@/lib/instruments/hues'
import { marketMap, pathOf, type MapIndustry, type MapOthers, type MapPlot, type MarketMapGeometry } from '@/lib/instruments/market-map'
import type { Connection } from '@/lib/instruments/view'
import MissingValue from '@/components/ui/MissingValue'
import LastYear from './LastYear'
import styles from './MarketMap.module.css'

/** The map is drawn for the width it has, in steps of this many pixels, so that every name is measured at its own size. */
const STEP = 16
/** From here up the industries' names stand around the land; under it, on their largest plot. */
const NAMED = 520
/** An industry has its hue where the map says how it or its companies did. Without a return there is nothing for a colour to say, and all of them are in ink, as those of no industry always are. */
const isRead = ({ change, companies }: MapIndustry) => Boolean(change) || companies.some((company) => company.change)
const hue = (industry: MapIndustry) => (isRead(industry) && !industry.none ? { '--h': hueOf(industry.name) } as CSSProperties : { '--zone': 'var(--text-small)' } as CSSProperties)
const share = (weight: number) => formatInstrumentValue(weight, { kind: 'percent', decimals: 1 })
const worth = (value: number, currency: string) => formatInstrumentValue(value, { kind: 'money-compact', currency })
const counted = (count: number, one: string, many: string) => `${count.toLocaleString('en-US')} ${count === 1 ? one : many}`

type Place = { industry: string; /** A company's code, or the others of the industry. */ plot?: string; /** Those others, as this drawing has them: a small one has more. */ rest?: MapOthers | null }

/**
 * A stock market as a land: its industries are the territories, each divided in a plot for
 * every company, and what is left of an industry is one more plot, Others. Every area is a
 * share of the market. Beside it, the company or the industry being read, and the industries
 * from the largest.
 *
 * It is a page's own chapter. The mouse reads what it points at; a tap reads, and a second one
 * opens the company.
 *
 * Usage: `<MarketMap label="Market map" name="Portugal" value={88e9} currency="EUR" industries={industries} line={lastYear} />`
 */
export default function MarketMap({ label, name, value, currency, about, industries, line }: {
  label: string
  /** The market: "Portugal". */
  name: string
  /** What it is worth, in `currency`. */
  value: number
  currency: string
  /** What has to be known of the value, under it. */
  about?: string
  /** Largest first. */
  industries: readonly MapIndustry[]
  /** The market's own last 12 months, drawn faint behind a company's. */
  line?: Connection['mini']
}) {
  const [place, setPlace] = useState<Place | null>(null), [last, setLast] = useState<Place | null>(null)
  const clear = useCallback(() => setPlace(null), [])
  const root = useDismiss<HTMLDivElement>(place !== null, clear)
  if (!industries.length) return null
  const read = (next: Place | null) => { setPlace(next); if (next) setLast(next) }
  // It opens on the largest company, wherever its industry comes.
  const largest = industries.flatMap((item) => item.companies.map((company) => ({ industry: item.key, plot: company.key, weight: company.weight }))).reduce<(Place & { weight: number }) | null>((most, item) => (most && most.weight >= item.weight ? most : item), null)
  const shown: Place = place ?? last ?? largest ?? { industry: industries[0].key }
  const industry = industries.find((item) => item.key === shown.industry) ?? industries[0]
  const plain = !industries.some(isRead), companies = industries.reduce((sum, item) => sum + item.companies.length + (item.others?.count ?? 0), 0)
  return (
    <ResearchChapter
      id="market-map"
      label={label}
      lead={<LeadStat value={worth(value, currency)} context={<>{counted(companies, 'company', 'companies')}, {counted(industries.filter(({ none }) => !none).length, 'industry', 'industries')}{about ? <span className={styles.about}>{about}</span> : null}</>} />}
      aside={(
        <>
          <Reading industry={industry} plot={shown.plot} rest={shown.rest} name={name} line={line} worth={(weight) => worth((value * weight) / 100, currency)} />
          <ChapterCard title="Industries" meta="Market value">
            <ul className={styles.rows} data-plain={plain || undefined} onPointerLeave={(event) => { if (event.pointerType === 'mouse') clear() }}>
              {industries.map((item) => (
                <li key={item.key}>
                  <button
                    type="button" aria-pressed={place?.industry === item.key && !place.plot} data-analytics-id="market_map_industry"
                    onPointerEnter={(event) => { if (event.pointerType === 'mouse') read({ industry: item.key }) }}
                    onFocus={() => read({ industry: item.key })} onClick={() => read({ industry: item.key })}
                  >
                    {plain ? null : <i className={atlas.swatch} style={hue(item)} aria-hidden="true" />}
                    <span>{item.name}</span>
                    <strong>{share(item.weight)}</strong>
                  </button>
                </li>
              ))}
            </ul>
          </ChapterCard>
        </>
      )}
    >
      <div ref={root} className={styles.map} data-market-map="" onPointerLeave={(event) => { if (event.pointerType === 'mouse') clear() }}>
        <ChartFrame ariaLabel={`The stock market of ${name} by industry and company. The larger the area of a company, the more the company is worth.`}>
          <ChartContainer className={styles.canvas} loadingText="">
            {({ width, height }) => <Land across={Math.round(width / STEP) * STEP} tall={height / width} industries={industries} place={place} onRead={read} />}
          </ChartContainer>
        </ChartFrame>
      </div>
    </ResearchChapter>
  )
}

function Land({ across, tall, industries, place, onRead }: { across: number; /** Its height for each pixel of width. */ tall: number; industries: readonly MapIndustry[]; place: Place | null; onRead: (place: Place | null) => void }) {
  const height = Math.round(across * tall), geometry = useMemo(() => marketMap(industries, { width: across, height }, across >= NAMED), [industries, across, height])
  const { box, centre, radius, territories } = geometry, id = useId().replace(/[^a-zA-Z0-9_-]/g, ''), touch = useRef(false)
  const parts = territories.map((territory) => ({ territory, industry: industries.find((item) => item.key === territory.key)! }))
  const lit = (industry: string) => (place ? (place.industry === industry ? 'on' : 'off') : undefined)
  const current = parts.flatMap(({ territory }, at) => territory.plots.filter((plot) => place?.industry === territory.key && place.plot === plot.key).map((plot) => ({ plot, at })))[0]
  const reads = (next: Place) => ({
    onPointerEnter: (event: PointerEvent) => { if (event.pointerType === 'mouse') onRead(next) },
    onPointerDown: (event: PointerEvent) => { touch.current = event.pointerType !== 'mouse' },
    onKeyDown: () => { touch.current = false },
    onFocus: () => { if (!touch.current) onRead(next) },
  })
  /** A first tap reads the company; the second opens it. */
  const open = (event: MouseEvent, next: Place) => {
    if (!touch.current || (place?.industry === next.industry && place.plot === next.plot)) return
    event.preventDefault()
    onRead(next)
  }
  return (
    <ChartPlot
      box={box}
      labels={parts.map(({ territory, industry }) => (
        <div key={industry.key} style={hue(industry)} data-state={lit(industry.key)} className={styles.names}>
          {territory.name ? <span className={styles.industry} style={{ ...labelPosition(box, territory.name.x, territory.name.y), transform: `translate(${(territory.name.across - 1) * 50}%, ${(territory.name.down - 1) * 50}%)` }}>{industry.name}</span> : null}
          {territory.plots.map((plot) => {
            const next = { industry: industry.key, plot: plot.key, rest: territory.others }, company = plot.others ? undefined : industry.companies.find((item) => item.key === plot.key)!, area = areaOf(plot, box)
            const shared = { className: styles.plot, style: area.style, ...reads(next) }
            const body = <Written plot={plot} place={area.label} />
            if (!company) return (
              <button key={plot.key} type="button" {...shared} data-others="" data-analytics-id="market_map_others" aria-label={`Others in ${industry.name}: ${counted(territory.others!.count, 'company', 'companies')}, ${share(territory.others!.weight)} of the market`} onClick={() => onRead(next)}>{body}</button>
            )
            const named = { 'data-analytics-id': 'market_map_company', 'aria-label': `${company.name}, ${company.key}: ${share(company.weight)} of the market, ${industry.name}` }
            return (
              company.href
                ? <Link key={plot.key} prefetch={false} {...shared} href={company.href} {...named} onClick={(event) => open(event, next)}>{body}</Link>
                : <button key={plot.key} type="button" {...shared} {...named} onClick={() => onRead(next)}>{body}</button>
            )
          })}
        </div>
      ))}
    >
      <defs>
        <radialGradient id={`${id}-light`} gradientUnits="userSpaceOnUse" cx={centre.x - radius * 0.34} cy={centre.y - radius * 0.5} r={radius * 1.5}><stop offset="0" className={styles.lit} /><stop offset="1" className={styles.unlit} /></radialGradient>
        <radialGradient id={`${id}-fade`} gradientUnits="userSpaceOnUse" cx={centre.x} cy={centre.y} r={box.width * 0.52}><stop offset="0.5" stopColor="#fff" /><stop offset="1" stopColor="#000" /></radialGradient>
        <mask id={`${id}-far`} maskUnits="userSpaceOnUse" x={0} y={0} width={box.width} height={box.height}><rect width={box.width} height={box.height} fill={`url(#${id}-fade)`} /></mask>
        {parts.map(({ territory }, at) => <clipPath key={territory.key} id={`${id}-${at}`}><path d={territory.path} /></clipPath>)}
      </defs>
      <path d={groundLines(geometry)} className={styles.lines} mask={`url(#${id}-far)`} />
      <path d={territories.map((territory) => territory.path).join('')} className={styles.under} />
      {parts.map(({ territory, industry }, at) => (
        <g key={industry.key} className={`${atlas.zoned} ${styles.territory}`} style={hue(industry)} data-state={lit(industry.key)}>
          <path d={territory.path} className={styles.ground} />
          <g clipPath={`url(#${id}-${at})`}>
            {territory.plots.map((plot, index) => (
              <path key={plot.key} d={pathOf(plot.points)} className={styles.parcel} data-others={plot.others ? '' : undefined} style={{ '--tint': `${Math.max(26, 46 - index * 5)}%`, '--tint-dark': `${Math.max(22, 36 - index * 4)}%` } as CSSProperties} />
            ))}
          </g>
          <path d={territory.path} fill={`url(#${id}-light)`} />
          <path d={territory.path} className={styles.coast} />
        </g>
      ))}
      {/* The plot being read: its own borders, and the coast where it has one. */}
      {current ? (
        <g className={styles.current}>
          <clipPath id={`${id}-read`}><path d={pathOf(current.plot.points)} /></clipPath>
          <mask id={`${id}-inland`} maskUnits="userSpaceOnUse" x={0} y={0} width={box.width} height={box.height}><path d={territories[current.at].path} className={styles.inland} /></mask>
          <path d={pathOf(current.plot.points)} mask={`url(#${id}-inland)`} />
          <g clipPath={`url(#${id}-${current.at})`}><path d={territories[current.at].path} clipPath={`url(#${id}-read)`} className={styles.shore} /></g>
        </g>
      ) : null}
    </ChartPlot>
  )
}

/** The page's own box over a plot, cut to its outline, so all of the plot and nothing else answers. */
function areaOf({ points, label }: MapPlot, box: PlotBox) {
  const xs = points.map((point) => point.x), ys = points.map((point) => point.y)
  const left = Math.min(...xs), top = Math.min(...ys), width = Math.max(...xs) - left || 1, height = Math.max(...ys) - top || 1
  const within = (x: number, y: number) => [plotPercent(x - left, width), plotPercent(y - top, height)] as const
  return {
    style: {
      left: plotPercent(left, box.width), top: plotPercent(top, box.height), width: plotPercent(width, box.width), height: plotPercent(height, box.height),
      clipPath: `polygon(${points.filter((_, index) => index % 2 === 0).map((point) => within(point.x, point.y).join(' ')).join(', ')})`,
    } as CSSProperties,
    label: label ? within(label.x, label.y) : null,
  }
}

/** What fits on a plot: the industry over its largest one, the code, and the name under it. */
function Written({ plot, place }: { plot: MapPlot; place: readonly [left: string, top: string] | null }) {
  if (!plot.label || !place) return null
  const { code, name, industry } = plot.label
  return (
    <span className={styles.written} style={{ left: place[0], top: place[1] }}>
      {industry.map((text) => <em key={text}>{text}</em>)}
      <b data-small={code === 'small' ? '' : undefined}>{plot.key}</b>
      {name.map((text) => <span key={text}>{text}</span>)}
    </span>
  )
}

/** The ground around the land, in the lines of the market map: they lean in towards it, as if it weighed. */
function groundLines({ box, centre, radius }: MarketMapGeometry): string {
  const every = radius / 4.5, step = every / 4
  const lean = (x: number, y: number) => {
    const dx = x - centre.x, dy = y - centre.y, pull = 0.16 * Math.exp(-((Math.hypot(dx, dy) / (radius * 1.15)) ** 2))
    return `${(x - dx * pull).toFixed(1)} ${(y - dy * pull).toFixed(1)}`
  }
  const steps = (length: number, size: number) => Array.from({ length: Math.ceil(length / size) + 1 }, (_, index) => Math.min(length, index * size))
  const from = (middle: number) => middle % every
  return [
    ...steps(box.height, every).map((y) => `M${steps(box.width, step).map((x) => lean(x, y + from(centre.y))).join('L')}`),
    ...steps(box.width, every).map((x) => `M${steps(box.height, step).map((y) => lean(x + from(centre.x), y)).join('L')}`),
  ].join('')
}

/** What is being read: a company, the others of an industry, or an industry as a whole. */
function Reading({ industry, plot, rest, name, line, worth: written }: { industry: MapIndustry; plot?: string; rest?: MapOthers | null; name: string; line?: Connection['mini']; worth: (weight: number) => string }) {
  const company = industry.companies.find((item) => item.key === plot), others = plot && !company ? rest : null
  const read = company ?? others ?? industry, count = others?.count ?? industry.companies.length + (industry.others?.count ?? 0)
  return (
    <div className={atlas.readingCard} aria-live="polite">
      <div className={atlas.readingHead}>{isRead(industry) ? <i className={atlas.swatch} style={hue(industry)} aria-hidden="true" /> : null}<b>{company?.key ?? (others ? 'Others' : industry.name)}</b></div>
      <p className={atlas.readingName}>{company ? company.name : counted(count, 'company', 'companies')}</p>
      {company || others ? <p className={atlas.readingRegion} style={hue(industry)}>{industry.name}</p> : null}
      <p className={styles.worth}><strong>{share(read.weight)}</strong> of the market, {written(read.weight)}</p>
      {company?.why && isRead(industry) ? <p className={styles.worth}>12-month return <MissingValue variant="label" subject="12-month return" reason={company.why} /></p> : null}
      <LastYear name={company?.name ?? industry.name} change={read.change} mini={company?.mini} behind={line ? { name, mini: line } : undefined} />
      {company?.href ? <Link prefetch={false} className={atlas.readingLink} href={company.href}>Open {company.key} →</Link> : null}
    </div>
  )
}
