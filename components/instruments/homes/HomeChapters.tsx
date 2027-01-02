'use client'

import { useState } from 'react'
import Columns from '@/components/charts/Columns'
import { ChoiceControl } from '@/components/instruments/Choice'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import { Block, Foot, type At, type Came } from '@/components/instruments/blocks/country-figures'
import PanelPair from '@/components/instruments/PanelPair'
import ResearchChapter from '@/components/stocks/research/ResearchChapter'
import { formatInstrumentValue, formatSignedInstrumentValue } from '@/lib/instruments/format'
import { borrowsIn, changed, INVESTMENTS, investedIn, noPast, opensHeld, pastTitle, percent, type HomeCosts, type HomeView, type Investment, type MoverRow } from '@/lib/instruments/home-costs'
import { ROOM_HOMES } from '@/lib/instruments/home-costs-room'
import { PastChart, PastLines, RentDots, TodayChart } from './HomeCharts'
import { useChoices, useHome, useLetPast, usePast } from './HomeChoices'
import { Movers, Stepper } from './HomeMovers'
import { Amounts, Headline, NoPast, Panels, Split, Stats } from './HomeParts'
import styles from './Homes.module.css'

/** Buying and renting, and letting a home: what `lib/instruments/home-costs.ts` says of a country, and how the reader changes it. */

type Homes = { costs: HomeCosts }
const PERCENT = { kind: 'percent', decimals: 1 } as const

/* ---------- Buying and renting ---------- */

/** Where the money of who rents is. One without a published return asks for it first, and is chosen once it has one: until then the figures are of what they were. */
function useInvested(costs: HomeCosts) {
  const { changes, change } = useChoices(), [asks, ask] = useState<Investment | null>(null)
  const options = costs.investments.map(({ key }) => ({ key, label: INVESTMENTS[key] }))
  const choose = (key: Investment) => { const next = investedIn(costs, changes, key); ask(next ? null : key); if (next) change(next) }
  const row: MoverRow | null = asks && { id: asks, label: `Return on ${INVESTMENTS[asks].toLowerCase()}`, small: '', unit: 'percent', value: null, text: null, published: false, step: 0.25, whole: false, least: -20, most: 50, scale: 1, ends: null, unsaid: null }
  return {
    control: costs.investments.some(({ value }) => value !== null) ? <ChoiceControl label="Money invested in" options={options} value={changes.invested} onChange={choose} analyticsId="home_costs_invested" /> : null,
    asked: row ? <div className={styles.asked}><div className={styles.name}><span>{row.label}</span><small>{`Your figure, a year. Until then, ${INVESTMENTS[changes.invested].toLowerCase()}.`}</small></div><Stepper key={row.id} row={row} onChange={(value) => { if (value === null) return; change(investedIn(costs, changes, asks!, value)!); ask(null) }} /></div> : null,
  }
}

/** The place of what is worked out from a rent, where there is none: it is asked for here too. */
function RentAsked({ costs, view, why }: Homes & { view: HomeView; why: string }) {
  const { changes, change } = useChoices(), row = view.moves.groups.flatMap(({ rows }) => rows).find(({ id }) => id === 'b:rent')
  return row ? <div className={styles.rent}><div className={styles.name}><span>Rent for the same home</span><small>{`${why}${view.inMoney ? ' In money a month.' : ' In % of the price a year.'}`}</small></div><Stepper row={row} label="Rent for the same home" onChange={(value) => change(changed(costs, changes, row.id, value === null ? null : value * row.scale))} /></div> : null
}
const NO_SAME = 'At no rent do both have the same.', PAST_RENT = 'Past rents are worked out from yours.'

function Today({ costs, view }: Homes & { view: HomeView }) {
  const { today } = view
  const { changes, change } = useChoices(), { control, asked } = useInvested(costs)
  return (
    <InstrumentPanel title="Bought today" meta={today.about} actions={control} note={<Foot note={today.note} sources={costs.sources.today} />}>
      {asked}
      {view.rentIs === 'missing' ? <RentAsked costs={costs} view={view} why={NO_SAME} /> : (
        <Split side={<Stats items={today.stats} />}>
          <Headline>{today.headline}</Headline>
          <TodayChart view={today} onYears={(years) => change(changed(costs, changes, 'b:years', years))} />
          <ul className={styles.said}>{today.said.map((line) => <li key={line}>{line}</li>)}</ul>
        </Split>
      )}
    </InstrumentPanel>
  )
}

function useHeld(costs: HomeCosts, holds: readonly number[], held: number) {
  const { hold } = useChoices()
  return holds.length > 1 ? <ChoiceControl label="Sold after" options={holds.map((years) => ({ key: String(years), label: `${years} years` }))} value={String(held)} onChange={(years) => hold(Number(years))} analyticsId="home_costs_held" /> : null
}
/** The past where it cannot be drawn: why, or the rent that it waits for. */
const Without = ({ costs, home, toLet }: Homes & { home: HomeView; toLet?: boolean }) => { const { changes } = useChoices(), title = pastTitle(opensHeld(costs), toLet), none = noPast(costs, borrowsIn(costs, changes, toLet === true)); return <InstrumentPanel title={title}>{none ? <NoPast {...none} subject={title} /> : <RentAsked costs={costs} view={home} why={PAST_RENT} />}</InstrumentPanel> }

function Past({ costs, home }: Homes & { home: HomeView }) {
  const [year, choose] = useState<number | null>(null), view = usePast(costs, year), control = useHeld(costs, view?.holds ?? [], view?.held ?? 0)
  if (!view) return <Without costs={costs} home={home} />
  return (
    <InstrumentPanel title={view.title} meta={view.about} actions={control} note={<Foot note={view.note} sources={costs.sources.past} />}>
      <Split side={view.empty ? <><h3 className={styles.sideTitle} aria-live="polite">{view.empty.title}</h3><NoPast reason={view.empty.reason} also={view.empty.also} subject={view.empty.title} /></> : <><h3 className={styles.sideTitle} aria-live="polite">{view.one.title}</h3><PastLines owner={view.one.owner} renter={view.one.renter} from={view.chosen} to={view.one.sold} /><Stats items={view.one.stats} /></>}>
        <Headline>{view.headline}</Headline>
        <p className={styles.overlap}>{view.overlaps}</p>
        <PastChart view={view} onYear={choose} />
      </Split>
    </InstrumentPanel>
  )
}

const Waits = ({ title, ...asked }: Homes & { view: HomeView; title: string }) => <InstrumentPanel title={title}><RentAsked {...asked} why={NO_SAME} /></InstrumentPanel>

const Gone = ({ view: { gone } }: { view: HomeView }) => {
  const most = Math.max(gone.renter, ...gone.owner.map(({ value }) => value))
  return (
    <InstrumentPanel title="Money not recovered" meta={gone.about}>
      <h3 className={styles.part}>Owner</h3>
      <Amounts rows={gone.owner} most={most} amount={gone.amount} total={{ label: 'Total', value: gone.ownerTotal }} />
      <h3 className={styles.part}>Renter</h3>
      <Amounts rows={[{ label: 'Rent', value: gone.renter }]} most={most} amount={gone.amount} quiet total={{ label: 'Total', value: gone.renter }} />
    </InstrumentPanel>
  )
}

/** A table with the homes down its side. On a phone they are across its head, and the name of a figure has a line of its own over the three, which leaves each amount a third of the width. Only one of the two is there to be read. */
function Kinds({ view: { kinds, inMoney, amount, rentIs } }: { view: HomeView }) {
  type Kind = typeof kinds.rows[number]
  const columns: { label: string; cell: (kind: Kind) => string }[] = [
    { label: 'Price', cell: (kind) => amount(kind.price) },
    ...(inMoney ? [{ label: 'Rent a month', cell: (kind: Kind) => amount(kind.monthly) }] : []),
    { label: 'Year of rent, % of price', cell: (kind) => percent(kind.rent) },
    { label: `Rent at which both have the same${inMoney ? ', a month' : ', % of price'}`, cell: (kind) => (kind.even === null ? 'None' : inMoney ? amount(kind.evenMonthly!) : percent(kind.even)) },
    { label: 'Owner has more from', cell: (kind) => kind.from },
    { label: 'Return a year if let', cell: (kind) => (kind.let === null ? kind.noLet : percent(kind.let)) },
  ]
  return (
    <InstrumentPanel title="House, flat and room" meta={kinds.about} note="Flat and room: assumptions.">
      <table className={styles.kinds} data-wide="">
        <thead><tr><th scope="col"><span className="sr-only">Home</span></th>{columns.map(({ label }) => <th key={label} scope="col">{label}</th>)}</tr></thead>
        <tbody>{kinds.rows.map((kind) => <tr key={kind.key}><th scope="row">{kind.name}<small>{kind.note}</small></th>{columns.map(({ label, cell }) => <td key={label}>{cell(kind)}</td>)}</tr>)}</tbody>
      </table>
      <table className={styles.kinds} data-narrow="">
        <thead><tr>{kinds.rows.map(({ key, name, note }) => <th key={key} scope="col">{name}<small>{note}</small></th>)}</tr></thead>
        {columns.map(({ label, cell }) => <tbody key={label}><tr><th scope="rowgroup" colSpan={kinds.rows.length}>{label}</th></tr><tr>{kinds.rows.map((kind) => <td key={kind.key}>{cell(kind)}</td>)}</tr></tbody>)}
      </table>
      <RentDots rows={kinds.rows} worked={rentIs === 'worked'} />
    </InstrumentPanel>
  )
}

function Buying({ costs }: Homes) {
  const view = useHome(costs)
  return (
    <Panels>
      <Today costs={costs} view={view} />
      <Past costs={costs} home={view} />
      <InstrumentPanel title="Effect of each figure" meta={view.moves.about}><Movers costs={costs} view={view} chapter="buying" sides={['Owner has more', 'Renter has more']} /></InstrumentPanel>
      {view.rentIs === 'missing' ? <PanelPair inside><Waits costs={costs} view={view} title="Money not recovered" /><Waits costs={costs} view={view} title="House, flat and room" /></PanelPair> : <PanelPair inside><Gone view={view} /><Kinds view={view} /></PanelPair>}
    </Panels>
  )
}

/* ---------- Letting a home ---------- */

const WITH = ['With the loan', 'Without a loan'] as const

function LetPast({ costs, home }: Homes & { home: HomeView }) {
  const view = useLetPast(costs), control = useHeld(costs, view?.holds ?? [], view?.held ?? 0)
  if (!view) return <Without costs={costs} home={home} toLet />
  const { withLoan, items, headline, about, stats, note } = view
  return (
    <InstrumentPanel title={view.title} meta={about} actions={control} note={<Foot note={note} sources={costs.sources.letPast} />}>
      <Split side={<Stats items={stats} />}>
        <Headline>{headline}</Headline>
        <p className={styles.overlap}>{view.overlaps}</p>
        <Columns
          ariaLabel={`${view.title}: return on own money a year`} unit={PERCENT} series={withLoan ? WITH : ['Letting']} layout="grouped" written="never" height="20rem" itemName="Bought in" tickLabel="Same money in government bonds"
          items={items.map(({ year, loan, without, bonds, none, said }) => ({ key: String(year), label: String(year), name: `Bought in ${year}`, said, values: withLoan ? [loan, without] : [without], missing: none, tick: bonds }))}
        />
      </Split>
    </InstrumentPanel>
  )
}

const WAYS = [{ key: 'whole', label: 'Whole home' }, { key: 'rooms', label: 'By room' }] as const
function First({ costs, view: { first } }: Homes & { view: HomeView }) {
  const { changes, change } = useChoices()
  return (
    <InstrumentPanel title="First year" meta={first.about} actions={<ChoiceControl label="Homes let" options={WAYS} value={first.byRoom ? 'rooms' : 'whole'} onChange={(way) => change(changed(costs, changes, 'l:let_by_room', way === 'rooms' ? 1 : 0))} analyticsId="home_costs_rooms" />} note={<Foot note={first.note} sources={costs.sources.first} />}>
      <Split side={<Stats items={first.stats} />}>
        <Amounts rows={[first.rent]} most={first.most} amount={first.amount} />
        <Amounts rows={first.taken} most={first.most} amount={first.amount} quiet minus />
        {first.back === null ? null : <Amounts rows={[{ label: 'Taken off salary tax', value: first.back }]} most={first.most} amount={first.amount} />}
        <Amounts rows={[]} most={1} amount={first.amount} total={{ label: first.leftLabel, value: first.left }} />
      </Split>
    </InstrumentPanel>
  )
}

/** To a tenth, as elsewhere here: a bar has room for no more. */
const tenth = (value: number | null) => (value === null ? null : Number(value.toFixed(1)))
const WHOLE = { kind: 'percent', decimals: 0 } as const
const Others = ({ view: { otherPrices: { about, items, withLoan, stats } } }: { view: HomeView }) => (
  <InstrumentPanel title="Return by price change" meta={about}>
    <Split side={<Stats items={stats} />}>
      <Columns
        ariaLabel="Return on own money a year, by yearly change in home prices" unit={PERCENT} series={withLoan ? WITH : ['Without a loan']} layout="grouped" written="each" height="18rem" itemName="Home prices"
        items={items.map(({ change, loan, without, none }) => { const label = change === 0 ? formatInstrumentValue(0, WHOLE) : formatSignedInstrumentValue(change, WHOLE); return { key: label, label, name: `Home prices ${label} a year`, values: (withLoan ? [loan, without] : [without]).map(tenth), missing: none } })}
      />
    </Split>
  </InstrumentPanel>
)

function Letting({ costs }: Homes) {
  const view = useHome(costs)
  return (
    <Panels>
      <LetPast costs={costs} home={view} />
      {view.rentIs === 'missing' ? <Waits costs={costs} view={view} title="First year" /> : <First costs={costs} view={view} />}
      {view.rentIs === 'missing' ? <Waits costs={costs} view={view} title="Return by price change" /> : <Others view={view} />}
      <InstrumentPanel title="Effect on the return" meta={view.movesReturn.about} note="Home price, rent, rates and other costs as in Buying and renting."><Movers costs={costs} view={view} chapter="letting" /></InstrumentPanel>
    </Panels>
  )
}

/* ---------- The chapters ---------- */

type Chapter = At & { costs: Came<HomeCosts>; /** The whole chapter as it waits. */ waiting: React.ReactNode }
const BUYING = 'Buying and renting', LETTING = 'Letting a home'
const RoomToday = () => { const view = useHome(ROOM_HOMES); return <Panels><Today costs={ROOM_HOMES} view={view} /></Panels> }
const RoomFirst = () => { const view = useHome(ROOM_HOMES); return <Panels><First costs={ROOM_HOMES} view={view} /></Panels> }

/** The place of an answer on its way is that of its first panel: how many follow, and how tall, is only known with it. */
export const BuyingChapter = ({ costs, waiting, ...at }: Chapter) => (
  <Block answer={costs} title={BUYING} room={<RoomToday />} waiting={waiting} chapter={(inside, unseen) => <ResearchChapter id={unseen ? 'buying-room' : 'buying'} label={BUYING}>{inside}</ResearchChapter>} {...at}>{(came) => <Buying costs={came} />}</Block>
)
export const LettingChapter = ({ costs, waiting, ...at }: Chapter) => (
  <Block answer={costs} title={LETTING} room={<RoomFirst />} waiting={waiting} chapter={(inside, unseen) => <ResearchChapter id={unseen ? 'letting-room' : 'letting'} label={LETTING}>{inside}</ResearchChapter>} {...at}>{(came) => <Letting costs={came} />}</Block>
)
