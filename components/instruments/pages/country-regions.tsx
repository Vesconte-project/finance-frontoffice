'use client'

import { useState, type ReactNode } from 'react'
import RegionMap from '@/components/charts/RegionMap'
import SeriesChart from '@/components/charts/SeriesChart'
import { ChoiceControl } from '@/components/instruments/Choice'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import RankedBars from '@/components/instruments/RankedBars'
import { SourceWords } from '@/components/instruments/SourceLines'
import { Block, None, type At, type Came } from '@/components/instruments/pages/country-figures'
import MarketLimit from '@/components/stocks/MarketLimit'
import ResearchChapter from '@/components/stocks/research/ResearchChapter'
import Button from '@/components/ui/Button'
import MissingValue from '@/components/ui/MissingValue'
import StatePrompt from '@/components/ui/StatePrompt'
import { dataOf, heldOf, limitOf, useKeyedReads, type Held } from '@/hooks/useKeyedReads'
import { NO_FIGURES, NO_FIGURES_HERE } from '@/lib/instruments/country-figures'
import { formatInstrumentDate } from '@/lib/instruments/format'
import { outlinesOf, type Outlines } from '@/lib/instruments/outlines'
import { leftOut, lineWords, MARKS, missingOf, placeFigure, placeIn, placeWords, ranked, FEW_PLACES, rowsOf, shadeLimits, shadesOf, viewWords, type NoPlaces, type Place, type PlaceFigure, type PlaceLine, type PlacesView, type RegionsOpening } from '@/lib/instruments/regions'
import styles from './CountryRegions.module.css'

/**
 * A country by region (`lib/instruments/regions.ts`): a choice of measure, a map with the list of the regions beside it, and
 * under them the line of the one that is chosen in either. Where nobody's outlines may be used there is no map, and the list
 * has the width; a country of one region has its line alone.
 */
const REGIONS = 'Regions'
/** Under that of the map, the list and the line, which is another at each width: `.late` keeps it, and stretches a panel to it. */
const ROOM = 'calc(var(--regions-room) - 4rem)'
type Open = RegionsOpening & { /** The country, as the backend names it. */ id: string; known: string | null; page: string }

export function RegionsChapter({ id, known, regions, waiting, ...at }: At & { id: string; known: string | null; regions: Came<RegionsOpening>; /** The chapter as it waits. */ waiting: ReactNode }) {
  const chapter = (inside: ReactNode) => <ResearchChapter id="regions" label={REGIONS}><div className={'then' in regions ? styles.late : undefined}>{inside}</div></ResearchChapter>
  return <div className={styles.rooms}><Block answer={regions} title={REGIONS} room={ROOM} waiting={waiting} around={chapter} {...at}>{(came) => chapter(<Regions {...came} id={id} known={known} page={at.page} />)}</Block></div>
}

/** In the place of figures that did not come, with the room of the ones before. */
const Instead = ({ held, name, room, page, again }: { held: Held<PlacesView | NoPlaces> | Held<PlaceLine> | undefined; name: string; room: string; page: string; again: () => void }) => {
  if (held === undefined) return <InstrumentPanel state="loading" minHeight={room} />
  const limit = limitOf<object>(held)
  return (
    <InstrumentPanel state="notice" minHeight={room}>
      {limit ? <MarketLimit wait={limit.wait} signedIn={limit.signedIn} page={page} of="instrument" />
        : <StatePrompt id="company.failed" params={{ ticker: name }} actions={(copy) => <Button size="sm" onClick={again} data-analytics-id="regions_retry">{copy.primary}</Button>} />}
    </InstrumentPanel>
  )
}

function Regions({ view: first, line, id, known, page }: Open) {
  const [asked, setAsked] = useState<PlaceFigure>(first.figure), [chosen, setChosen] = useState<Pick<Place, 'id' | 'parent'>>(() => ranked(first.places)[0])
  const site = `/api/instruments/${encodeURIComponent(id)}`, on = known ? `&known=${known}` : ''
  const views = useKeyedReads<PlacesView | NoPlaces>({ [first.figure]: first }, asked, `${site}/places?figure=${asked}${on}`)
  // While another is read, the one here stays, with its own words over it.
  const [figure, setFigure] = useState(first.figure), [opened] = useState(`${first.figure}/${chosen.id}`), [drawn, setDrawn] = useState(opened), [turned, setTurned] = useState(false)
  if (!views.wanted && figure !== asked) setFigure(asked)
  const answer = dataOf(views.held[figure]), none = answer !== null && 'none' in answer, view = answer === null || 'none' in answer ? null : answer, place = view ? placeIn(view.places, chosen) : null, wanted = place ? `${figure}/${place.id}` : drawn, [of, at] = wanted.split('/')
  const lines = useKeyedReads<PlaceLine>({ [opened]: heldOf(line) }, wanted, `${site}/place-line?place=${at}&figure=${of}${on}`)
  if (!lines.wanted && drawn !== wanted) { setDrawn(wanted); setTurned(true) }
  const choose = (key: string) => { const next = view!.places.find((one) => one.id === key)!; lines.retry(`${figure}/${key}`); setChosen(next) }
  const read = lines.held[drawn], one = dataOf(read), says = view && place ? saysOf(view, place) : null, alone = first.places.length === 1
  return (
    <div className={styles.regions}>
      <ChoiceControl label="Measure" value={asked} onChange={(next) => { views.retry(next); setAsked(next) }} options={first.figures.map((key) => ({ key, label: placeFigure(key).label }))} listed />
      {view && place ? (alone ? null : <Places view={view} place={place} busy={views.wanted} onSelect={choose} />)
        : none ? <None title={placeFigure(figure).label} subject={placeFigure(figure).label} reason={NO_FIGURES} why={NO_FIGURES_HERE} />
          : <Instead held={views.held[figure]} name={placeFigure(figure).label} room="34rem" page={page} again={() => views.again(figure)} />}
      {none ? null : one ? <Line line={one} alone={alone} later={alone && view ? leftOut(view) : null} credited={!alone && Boolean(view?.sources.length)} busy={lines.wanted || views.wanted} /> : <Instead held={read} name={place?.name ?? 'This region'} room="28rem" page={page} again={() => lines.again(drawn)} />}
      <p className="sr-only" role="status">{turned && !lines.wanted && place ? `${place.name}: ${says}` : null}</p>
    </div>
  )
}

const saysOf = (view: PlacesView, place: Place) => (place.value === null ? missingOf(place) : placeWords(view, place.value))

function Places({ view, place, busy, onSelect }: { view: PlacesView; place: Place; busy: boolean; onSelect: (key: string) => void }) {
  const { figure, level, unit, places, whole } = view, { label, signed, note, adds } = placeFigure(figure), later = leftOut(view), order = ranked(places), outlines = outlinesOf(place.id, level)
  const shades = shadesOf(view), someWithout = places.some(({ value }) => value === null), name = `${label} by region`, country = whole && `${whole.name}${whole.marks.length ? ` (${whole.marks.map((mark) => MARKS[mark].toLowerCase()).join(', ')})` : ''}`
  const bars = <RankedBars ariaLabel={name} unit={unit} rows={rowsOf(places, outlines ? shades : undefined)} signed={signed && 'neutral'} reference={whole && country && !adds ? { value: whole.value, label: country } : undefined} selected={place.id} onSelect={onSelect} flows={!outlines} wide={outlines ? 10 : 16} />
  const list = whole && adds ? <div className={styles.listed}><p className={styles.whole}>{country} <strong>{placeWords(view, whole.value)}</strong></p>{bars}</div> : bars
  return (
    <div className={styles.busy} aria-busy={busy || undefined}>
      <InstrumentPanel meta={viewWords(view)} note={<>{view.period ? null : <span className={styles.foot}>{FEW_PLACES}</span>}{later ? <span className={styles.foot}>{later}</span> : null}{note ? <span className={styles.foot}>{note}</span> : null}<SourceWords sources={view.sources} />{outlines ? <Credit {...outlines} /> : null}</>}>
        {outlines ? (
          <div className={styles.pair}>
            <div>
              <RegionMap
                country={place.id.slice(0, 2)} level={level} outlines={outlines} ariaLabel={`${name}, map`} selected={place.id} onSelect={onSelect}
                places={order.map((one) => ({ key: one.id, name: one.name, says: saysOf(view, one), shade: shades.get(one.id) }))}
                limits={shadeLimits(view, shades)} without={someWithout ? (view.period ? `No figure for ${formatInstrumentDate(view.period)}` : 'No shared year') : undefined}
              />
              <p className={styles.chosen}><strong>{place.name}</strong> <span>{saysOf(view, place)}</span></p>
            </div>
            {list}
          </div>
        ) : list}
      </InstrumentPanel>
    </div>
  )
}

/** Who drew the outlines, as each asks to be named, and that they are drawn with fewer points here. */
const Credit = ({ credit }: Outlines) => <span className={styles.foot}>Outlines, simplified: {credit.map(({ words, href }, index) => <span key={href}>{index ? ', ' : null}<a href={href} target="_blank" rel="noreferrer">{words}</a></span>)}.</span>

/** `alone`: no map and list over the line say the measure. `credited`: they name its source, which is that of the country too. */
function Line({ line, alone, later, credited, busy }: { line: PlaceLine; alone: boolean; /** What no panel over this one says: why it does not go on. */ later: string | null; credited: boolean; busy: boolean }) {
  const { label, counts, note, signed, per, adds } = placeFigure(line.figure), { points, breaks } = line, whole = adds ? null : line.whole, said = [alone ? note : null, lineWords(line), later].filter(Boolean).join(' ')
  const named = !credited && line.sources.length > 0, foot = said || named ? <>{said ? <span className={styles.foot}>{said}</span> : null}{named ? <SourceWords sources={line.sources} /> : null}</> : undefined
  return (
    <div className={styles.busy} aria-busy={busy || undefined}>
      <InstrumentPanel title={line.name} meta={alone ? counts : label} note={foot}>
        <div className={styles.line}>
          {points.length && line.unit ? (
            <SeriesChart
              ariaLabel={`${label}, ${line.name}`} unit={line.unit} headline="level" signed={signed} counts={per} fill="none" gaps={line.gaps.filter(({ series }) => whole || series === 'own')}
              series={[{ key: 'own', label: line.name, points, ...(breaks ? { breaks } : {}) }, ...(whole ? [{ key: 'whole', label: whole.name, points: whole.points, ...(whole.breaks ? { breaks: whole.breaks } : {}) }] : [])]}
            />
          ) : <MissingValue variant="label" subject={line.name} reason="No figures" />}
        </div>
      </InstrumentPanel>
    </div>
  )
}
