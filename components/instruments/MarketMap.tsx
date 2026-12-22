'use client'

import Link from 'next/link'
import { useCallback, useId, useMemo, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent } from 'react'
import atlas from '@/components/atlas/RelationshipOrbit.module.css'
import { useDismiss } from '@/components/charts/chartKit'
import ChartFrame, { ChartPlot } from '@/components/stocks/research/ChartFrame'
import ResearchChapter, { ChapterCard, LeadStat } from '@/components/stocks/research/ResearchChapter'
import { labelPosition, type PlotBox } from '@/lib/chart-labels'
import { formatInstrumentValue } from '@/lib/instruments/format'
import { hueOf } from '@/lib/instruments/hues'
import { marketMap, type MapCompany, type MapIndustry, type MarketMapGeometry } from '@/lib/instruments/market-map'
import type { Connection } from '@/lib/instruments/view'
import LastYear from './LastYear'
import styles from './MarketMap.module.css'

const WIDE: PlotBox = { width: 900, height: 590 }, COMPACT: PlotBox = { width: 350, height: 350 }
/** A ball this large carries its company's name under the code. */
const NAMED = 46, CODED = 15
const hue = (industry: string) => ({ '--h': hueOf(industry) }) as CSSProperties
const share = (weight: number) => formatInstrumentValue(weight, { kind: 'percent', decimals: 1 })
const counted = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`

type Place = { industry: string; company?: string }

/**
 * A stock market as a land: its industries are the territories and its companies the balls,
 * both sized by market value, in the language of the market map. Beside it, the company or
 * the industry being read, and the industries from the largest.
 *
 * It is a page's own chapter. The mouse reads what it points at; a tap reads, and a second one
 * opens the company.
 *
 * Usage: `<MarketMap label="Market map" name="Portugal" value="€88B" industries={industries} line={lastYear} />`
 */
export default function MarketMap({ label, name, value, industries, line }: {
  label: string
  /** The market: "Portugal". */
  name: string
  /** What it is worth, written. */
  value: string
  /** Largest first. */
  industries: readonly MapIndustry[]
  /** The market's own last 12 months, drawn faint behind a company's. */
  line?: Connection['mini']
}) {
  const [place, setPlace] = useState<Place | null>(null), [last, setLast] = useState<Place | null>(null)
  const clear = useCallback(() => setPlace(null), [])
  const root = useDismiss<HTMLDivElement>(place !== null, clear)
  const wide = useMemo(() => marketMap(industries, WIDE), [industries]), compact = useMemo(() => marketMap(industries, COMPACT), [industries])
  if (!industries.length) return null
  const read = (next: Place | null) => { setPlace(next); if (next) setLast(next) }
  const shown = place ?? last ?? { industry: industries[0].key, company: industries[0].companies[0]?.key }
  const industry = industries.find((item) => item.key === shown.industry) ?? industries[0], company = industry.companies.find((item) => item.key === shown.company)
  const companies = industries.reduce((sum, item) => sum + item.companies.length + (item.smaller ?? 0), 0)
  const plot = (geometry: MarketMapGeometry, variant: 'wide' | 'compact') => <Land geometry={geometry} variant={variant} industries={industries} place={place} onRead={read} />
  return (
    <ResearchChapter
      id="market-map"
      label={label}
      lead={<LeadStat value={value} context={`${counted(companies, 'company', 'companies')}, ${counted(industries.length, 'industry', 'industries')}`} />}
      aside={(
        <>
          <Reading industry={industry} company={company} name={name} line={line} />
          <ChapterCard title="Industries" meta="Market value">
            <ul className={styles.rows} onPointerLeave={(event) => { if (event.pointerType === 'mouse') clear() }}>
              {industries.map((item) => (
                <li key={item.key}>
                  <button
                    type="button" aria-pressed={place?.industry === item.key && !place.company} data-analytics-id="market_map_industry"
                    onPointerEnter={(event) => { if (event.pointerType === 'mouse') read({ industry: item.key }) }}
                    onFocus={() => read({ industry: item.key })} onClick={() => read({ industry: item.key })}
                  >
                    <i className={atlas.swatch} style={hue(item.name)} aria-hidden="true" />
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
        <ChartFrame ariaLabel={`The stock market of ${name} by industry and company. The larger the ball, the more the company is worth.`}>
          {plot(wide, 'wide')}
          {plot(compact, 'compact')}
        </ChartFrame>
      </div>
    </ResearchChapter>
  )
}

function Land({ geometry, variant, industries, place, onRead }: { geometry: MarketMapGeometry; variant: 'wide' | 'compact'; industries: readonly MapIndustry[]; place: Place | null; onRead: (place: Place | null) => void }) {
  const { box, centre, territories } = geometry, id = useId().replace(/[^a-zA-Z0-9_-]/g, ''), touch = useRef(false)
  const parts = territories.map((territory) => ({ territory, industry: industries.find((item) => item.key === territory.key)! }))
  const lit = (industry: string) => (place ? (place.industry === industry ? 'on' : 'off') : undefined)
  const point = (next: Place) => ({
    onPointerEnter: (event: PointerEvent) => { if (event.pointerType === 'mouse') onRead(next) },
    onPointerDown: (event: PointerEvent) => { touch.current = event.pointerType !== 'mouse' },
  })
  /** A first tap reads the company; the second opens it. */
  const open = (event: MouseEvent, next: Place) => {
    if (!touch.current || place?.company === next.company) return
    event.preventDefault()
    onRead(next)
  }
  return (
    <ChartPlot
      box={box}
      variant={variant}
      labels={parts.map(({ territory, industry }) => (
        <div key={industry.key} style={hue(industry.name)} data-state={lit(industry.key)} className={styles.names}>
          {territory.label ? <span className={styles.industry} style={labelPosition(box, territory.label.x, territory.label.y)}>{territory.label.lines.map((text) => <span key={text}>{text} </span>)}</span> : null}
          {territory.balls.map((ball) => {
            const company = industry.companies.find((item) => item.key === ball.key)!, next = { industry: industry.key, company: company.key }
            return (
              <Link
                key={ball.key} prefetch={false} href={company.href ?? `/stocks/${encodeURIComponent(company.key)}`} className={styles.company}
                style={{ ...labelPosition(box, ball.x, ball.y), '--size': `${(ball.radius * 200) / box.width}%`, '--r': ball.radius } as CSSProperties}
                data-current={place?.company === company.key || undefined} data-analytics-id="market_map_company"
                aria-label={`${company.name}, ${company.key}: ${share(company.weight)} of the market, ${industry.name}`}
                {...point(next)} onClick={(event) => open(event, next)} onKeyDown={() => { touch.current = false }} onFocus={() => { if (!touch.current) onRead(next) }}
              >
                {ball.radius >= CODED ? <b>{company.key}</b> : null}
                {ball.radius >= NAMED ? <span>{company.name}</span> : null}
              </Link>
            )
          })}
        </div>
      ))}
    >
      <defs>
        <radialGradient id={`${id}-${variant}-shade`}><stop offset="0.45" className={styles.shade} /><stop offset="1" className={styles.gone} /></radialGradient>
        <radialGradient id={`${id}-${variant}-shine`}><stop offset="0" className={styles.shine} /><stop offset="1" className={styles.unlit} /></radialGradient>
        <linearGradient id={`${id}-${variant}-rim`} x1="0.2" y1="0" x2="0.75" y2="1"><stop offset="0" className={styles.rimLit} /><stop offset="0.5" className={styles.unlit} /><stop offset="1" className={styles.rimBack} /></linearGradient>
        {parts.map(({ industry }, index) => (
          <radialGradient key={industry.key} id={`${id}-${variant}-${index}`} cx="0.46" cy="0.42" r="0.62" fx="0.33" fy="0.24" style={hue(industry.name)}>
            <stop offset="0" className={styles.light} /><stop offset="0.38" className={styles.plain} /><stop offset="0.76" className={styles.deep} /><stop offset="1" className={styles.deepest} />
          </radialGradient>
        ))}
        {parts.map(({ industry }, index) => (
          <radialGradient key={industry.key} id={`${id}-${variant}-${index}-glow`} style={hue(industry.name)}><stop offset="0.3" className={styles.glow} /><stop offset="1" className={styles.dim} /></radialGradient>
        ))}
        <radialGradient id={`${id}-${variant}-fade`} gradientUnits="userSpaceOnUse" cx={centre.x} cy={centre.y} r={box.width * 0.52}><stop offset="0.5" stopColor="#fff" /><stop offset="1" stopColor="#000" /></radialGradient>
        <mask id={`${id}-${variant}-far`} maskUnits="userSpaceOnUse" x={0} y={0} width={box.width} height={box.height}><rect width={box.width} height={box.height} fill={`url(#${id}-${variant}-fade)`} /></mask>
      </defs>
      <path d={groundLines(geometry)} className={styles.lines} mask={`url(#${id}-${variant}-far)`} />
      <path d={territories.map((territory) => territory.path).join('')} className={styles.under} />
      {parts.map(({ territory, industry }, index) => (
        <g key={industry.key} className={`${atlas.zoned} ${styles.territory}`} style={hue(industry.name)} data-state={lit(industry.key)}>
          <g {...point({ industry: industry.key })} onClick={() => onRead({ industry: industry.key })}>
            <path d={territory.path} className={styles.ground} />
          </g>
          <clipPath id={`${id}-${variant}-${index}-land`}><path d={territory.path} /></clipPath>
          <g clipPath={`url(#${id}-${variant}-${index}-land)`} className={styles.ball}>
            {territory.balls.map((ball) => <circle key={ball.key} cx={ball.x} cy={ball.y} r={ball.radius * 2.1} fill={`url(#${id}-${variant}-${index}-glow)`} />)}
          </g>
          <path d={territory.path} className={styles.coast} />
          {territory.balls.map((ball) => (
            <g key={ball.key} className={styles.ball} data-current={place?.company === ball.key || undefined}>
              <Marble x={ball.x} y={ball.y} radius={ball.radius} paint={`${id}-${variant}`} hue={index} />
              <circle cx={ball.x} cy={ball.y} r={ball.radius + 4} className={styles.ring} />
            </g>
          ))}
        </g>
      ))}
    </ChartPlot>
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

/** A ball lit from the upper left: its shadow on the land, its body, the light on it and its edge. */
function Marble({ x, y, radius: r, paint, hue: index }: { x: number; y: number; radius: number; paint: string; hue: number }) {
  return (
    <>
      <ellipse cx={x + r * 0.12} cy={y + r * 0.28} rx={r * 1.22} ry={r * 1.16} fill={`url(#${paint}-shade)`} />
      <circle cx={x} cy={y} r={r} fill={`url(#${paint}-${index})`} />
      <ellipse cx={x - r * 0.34} cy={y - r * 0.46} rx={r * 0.52} ry={r * 0.38} fill={`url(#${paint}-shine)`} transform={`rotate(-36 ${x - r * 0.34} ${y - r * 0.46})`} />
      <circle cx={x} cy={y} r={r - 0.5} fill="none" stroke={`url(#${paint}-rim)`} strokeWidth={1} />
    </>
  )
}

/** What is being read: a company, or an industry as a whole. */
function Reading({ industry, company, name, line }: { industry: MapIndustry; company?: MapCompany; name: string; line?: Connection['mini'] }) {
  const read = company ?? industry, count = industry.companies.length + (industry.smaller ?? 0)
  return (
    <div className={atlas.readingCard} aria-live="polite">
      <div className={atlas.readingHead}><i className={atlas.swatch} style={hue(industry.name)} aria-hidden="true" /><b>{company ? company.key : industry.name}</b></div>
      <p className={atlas.readingName}>{company ? company.name : counted(count, 'company', 'companies')}</p>
      {company ? <p className={atlas.readingRegion} style={hue(industry.name)}>{industry.name}</p> : null}
      <p className={styles.worth}><strong>{share(read.weight)}</strong> of the market{read.value ? `, ${read.value}` : ''}</p>
      <LastYear name={company?.name ?? industry.name} change={read.change} mini={company?.mini} behind={line ? { name, mini: line } : undefined} />
      {company ? <Link prefetch={false} className={atlas.readingLink} href={company.href ?? `/stocks/${encodeURIComponent(company.key)}`}>Open {company.key} →</Link> : null}
    </div>
  )
}
