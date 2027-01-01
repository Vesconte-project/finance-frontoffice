'use client'

import { useState, type ReactNode } from 'react'
import RegionMap from '@/components/charts/RegionMap'
import SeriesChart from '@/components/charts/SeriesChart'
import { ChoiceControl } from '@/components/instruments/Choice'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import RankedBars from '@/components/instruments/RankedBars'
import { SourceWords } from '@/components/instruments/SourceLines'
import { Block, None, type At, type Came } from '@/components/instruments/blocks/country-figures'
import MarketLimit from '@/components/stocks/MarketLimit'
import ResearchChapter from '@/components/stocks/research/ResearchChapter'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import MissingValue from '@/components/ui/MissingValue'
import StatePrompt from '@/components/ui/StatePrompt'
import { dataOf, heldOf, limitOf, useKeyedReads, type Held } from '@/hooks/useKeyedReads'
import { NO_FIGURES, NO_FIGURES_HERE } from '@/lib/instruments/country-figures'
import { PLACES, roomRegions } from '@/lib/instruments/country-rooms'
import { outlinesOf, type Outlines } from '@/lib/instruments/outlines'
import { calledOf, foundIn, leftOut, lineWords, MARKS, missingOf, placeFigure, placeIn, placeWords, ranked, rentWords, fewPlaces, rowsOf, SEARCHED, shadeLimits, shadesOf, viewWords, withoutWords, type NoPlaces, type Place, type PlaceFigure, type PlaceLine, type PlacesView, type RegionsOpening } from '@/lib/instruments/regions'
import styles from './CountryRegions.module.css'

/**
 * A country by region (`lib/instruments/regions.ts`): a choice of measure, a map with the list of the regions beside it, and
 * under them the line of the one that is chosen in either. Where nobody's outlines may be used there is no map, and the list
 * has the width; a country of one region has its line alone. A long list has a box to find a place by its name.
 */
const REGIONS = 'Regions'
type Open = RegionsOpening & { /** The country, as the backend names it. */ id: string; known: string | null; page: string }

export function RegionsChapter({ id, known, regions, waiting, ...at }: At & { id: string; known: string | null; regions: Came<RegionsOpening>; /** The chapter as it waits. */ waiting: ReactNode }) {
  const chapter = (inside: ReactNode, unseen?: true) => <ResearchChapter id={unseen ? 'regions-place' : 'regions'} label={REGIONS}>{inside}</ResearchChapter>
  // Of a country that is not in the table the backend has no regions: it stands from the start as it will, and no map has a place.
  const has = Object.hasOwn(PLACES, id)
  return <Block answer={regions} title={REGIONS} room={has ? <Room id={id} page={at.page} /> : null} waits={has ? undefined : waiting} waiting={waiting} chapter={chapter} {...at}>{(came) => <Regions {...came} id={id} known={known} page={at.page} />}</Block>
}

/** The rows that the list of the country opens on, none of them real, and the room of its map. It asks for nothing. */
function Room({ id, page }: Pick<Open, 'id' | 'page'>) {
  const [opening] = useState(() => roomRegions(id))
  return opening && <Regions {...opening} id={id} known={null} page={page} />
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

function Regions({ view: first, line, many, id, known, page }: Open & { /** Unseen, it draws only some of so many places. */ many?: number }) {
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
      {view && place ? (alone ? null : <Places view={view} place={place} busy={views.wanted} onSelect={choose} many={many} />)
        : none ? <None title={placeFigure(figure).label} subject={placeFigure(figure).label} reason={NO_FIGURES} why={NO_FIGURES_HERE} />
          : <Instead held={views.held[figure]} name={placeFigure(figure).label} room="34rem" page={page} again={() => views.again(figure)} />}
      {none ? null : one ? <Line line={one} alone={alone} later={alone && view ? leftOut(view) : null} credited={!alone && Boolean(view?.sources.length)} busy={lines.wanted || views.wanted} /> : <Instead held={read} name={place?.name ?? 'This region'} room="28rem" page={page} again={() => lines.again(drawn)} />}
      <p className="sr-only" role="status">{turned && !lines.wanted && place ? `${place.name}: ${says}` : null}</p>
    </div>
  )
}

const saysOf = (view: PlacesView, place: Place) => (place.value === null ? missingOf(place) : placeWords(view, place.value))

function Places({ view, place, busy, onSelect, many }: { view: PlacesView; place: Place; busy: boolean; onSelect: (key: string) => void; many?: number }) {
  const { figure, level, unit, places, whole, period } = view, { label, signed, note, adds, rent } = placeFigure(figure), later = leftOut(view), order = ranked(places), outlines = outlinesOf(view), called = calledOf(view), [term, setTerm] = useState('')
  const shades = shadesOf(view), name = `${label} by ${called.one}`, country = whole && `${whole.name}${whole.marks.length ? ` (${whole.marks.map((mark) => MARKS[mark].toLowerCase()).join(', ')})` : ''}`
  // The bars keep their scale while a name is looked for. A measure of fewer places has no box, and is not cut by what was written in it.
  const searched = (many ?? places.length) >= SEARCHED, found = searched && term.trim() ? foundIn(places, term) : null, values = places.flatMap(({ value }) => (value === null ? [] : [value]))
  const bars = <RankedBars ariaLabel={name} unit={unit} rows={rowsOf(found ?? places, outlines ? shades : undefined, period)} {...(found ? { max: Math.max(...values), min: Math.min(...values), even: true } : {})} signed={signed && 'neutral'} reference={whole && country && !adds ? { value: whole.value, label: country } : undefined} selected={place.id} onSelect={onSelect} flows={!outlines} wide={outlines ? 10 : 16} />
  const search = searched ? (
    <div className={styles.search}>
      <Input type="search" placeholder={`Find a ${called.one}`} aria-label={`Find a ${called.one}`} value={term} onChange={(event) => setTerm(event.target.value)} autoComplete="off" />
      <p aria-live="polite">{found ? (found.length ? `${found.length} found` : `No ${called.one} matches.`) : null}</p>
    </div>
  ) : null
  const all = whole && adds ? <p className={styles.whole}>{country} <strong>{placeWords(view, whole.value)}</strong></p> : null
  const list = search || all ? <div className={styles.listed} data-searched={search ? '' : undefined}><div>{all}{search}</div>{found?.length === 0 ? null : bars}</div> : bars
  const told = rent ? <Told view={view} place={place} /> : null
  return (
    <div className={styles.busy} aria-busy={busy || undefined}>
      <InstrumentPanel meta={viewWords(view)} note={<>{view.period ? null : <span className={styles.foot}>{fewPlaces(figure)}</span>}{later ? <span className={styles.foot}>{later}</span> : null}{note ? <span className={styles.foot}>{note}</span> : null}<SourceWords sources={view.sources} />{outlines ? <Credit {...outlines} /> : null}</>}>
        {outlines ? (
          <div className={styles.pair}>
            <div>
              <RegionMap
                country={outlines.country} level={level} outlines={outlines} ariaLabel={`${name}, map`} selected={place.id} onSelect={onSelect}
                places={order.map((one) => ({ key: one.id, name: one.name, says: saysOf(view, one), shade: shades.get(one.id) }))}
                limits={shadeLimits(view, shades)} without={withoutWords(view)} unseen={many === undefined ? undefined : true}
              />
              {told ?? <p className={styles.chosen}><strong>{place.name}</strong> <span>{saysOf(view, place)}</span></p>}
            </div>
            {list}
          </div>
        ) : <>{told}{list}</>}
      </InstrumentPanel>
    </div>
  )
}

/** The chosen place with what its figure is worked out from. */
const Told = ({ view, place }: { view: PlacesView; place: Place }) => (
  <div className={styles.told}>
    <p><strong>{place.name}</strong> <span>{saysOf(view, place)}</span></p>
    {place.rent ? <dl>{rentWords(view, place).map(({ label, says }) => <div key={label}><dt>{label}</dt><dd>{says ?? <MissingValue variant="label" subject={label} reason="No figures" />}</dd></div>)}</dl> : null}
  </div>
)

/** Who drew the outlines, as each asks to be named, and that they are drawn with fewer points here. */
const Credit = ({ credit, sentences }: Outlines) => <span className={styles.foot}>Outlines, simplified{sentences ? '. ' : ': '}{credit.map(({ words, href }, index) => <span key={href}>{index ? (sentences ? '. ' : ', ') : null}<a href={href} target="_blank" rel="noreferrer">{words}</a></span>)}.</span>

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
