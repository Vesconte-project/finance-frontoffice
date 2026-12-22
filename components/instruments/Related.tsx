'use client'

import Link from 'next/link'
import { OrbitFocusProvider, OrbitReading, hueStyle, useOrbitFocus, type OrbitCompany, type OrbitZone } from '@/components/atlas/OrbitFocus'
import RelationshipOrbit from '@/components/atlas/RelationshipOrbit'
import MiniLine from '@/components/instruments/MiniLine'
import ResearchChapter, { ChapterCard } from '@/components/stocks/research/ResearchChapter'
import { changeTone, formatInstrumentChange } from '@/lib/instruments/format'
import { INSTRUMENT_KINDS, type InstrumentKind } from '@/lib/instruments/kinds'
import { AGAINST, relatedSectors, type RelatedSector } from '@/lib/instruments/related'
import type { Connection } from '@/lib/instruments/view'
import styles from './Related.module.css'

/** One hue a kind on every page, far enough apart to tell on the orbit. */
const HUES: Record<InstrumentKind | typeof AGAINST, number> = {
  company: 110, fund: 262, index: 288, country: 172, currency: 212, commodity: 34, crypto: 320, macro: 58, 'central-bank': 235, yields: 195, credit: 340, [AGAINST]: 8,
}
/** Rows beside the orbit, as many as stand by its side. The others are read on it. */
const LISTED = 7
const nameOf = (key: RelatedSector['key']) => (key === AGAINST ? 'Moves against' : INSTRUMENT_KINDS[key].group)

/**
 * What an instrument moves with and against: the orbit of a company's Relationships, with the
 * kinds of thing as its regions, and beside it the one being read and the strongest ties.
 *
 * It is a page's own chapter. A connection without a measured `tie` is not drawn.
 *
 * Usage: `<Related name="Portugal" line={lastYear} connections={connections} />`
 */
export default function Related({ name, line, connections }: {
  /** The centre: "Portugal", "Crude oil". */
  name: string
  /** Its own last 12 months, drawn faint behind the line of what is being read. */
  line?: Connection['mini']
  connections: readonly Connection[]
}) {
  const sectors = relatedSectors(connections)
  if (!sectors.length) return null
  const zones: Record<string, OrbitZone> = Object.fromEntries(sectors.map(({ key }) => [key, { label: nameOf(key), hue: HUES[key] }]))
  const ties = sectors.flatMap(({ key, items }) => items.map((item): OrbitCompany & { item: Connection } => ({
    item, symbol: item.short ?? item.name, name: item.short && item.short !== item.name ? item.name : null, zoneId: key, correlation: Math.abs(item.tie!), opposite: item.tie! < 0,
    href: item.href, basis: item.basis, detail: <Year name={name} line={line} item={item} />,
  }))).sort((a, b) => b.correlation - a.correlation)
  return (
    <OrbitFocusProvider symbol={name} zoneId="" zones={zones} ties={ties} rest={ties[0].symbol}>
      <ResearchChapter
        id="related"
        label="Related"
        aside={(
          <>
            <OrbitReading variant="aside" />
            <ChapterCard title="In 12 months"><Changes ties={ties.slice(0, LISTED)} /></ChapterCard>
          </>
        )}
      >
        <RelationshipOrbit
          zoneOrder={sectors.map(({ key }) => key)} hidden={0} signUpHref="" signInHref="" scale="even" keyed
          description={`${name} at the centre, with what moves with it or against it around it, by kind. The closer one sits, the stronger the tie, from 0 to 1.`}
        />
      </ResearchChapter>
    </OrbitFocusProvider>
  )
}

/** The last year of what is being read, over the subject's own. */
function Year({ name, line, item: { mini, change, name: own } }: { name: string; line?: Connection['mini']; item: Connection }) {
  if (!mini || !change) return null
  return (
    <div className={styles.year}>
      <MiniLine values={mini} behind={line} className={styles.line} />
      <p className={styles.keys}><span><i />{own}</span>{line ? <span data-behind=""><i />{name}</span> : null}</p>
      <p className={styles.change}><strong data-tone={changeTone(change.value, change.tone)}>{formatInstrumentChange(change)}</strong> in 12 months</p>
    </div>
  )
}

/** The strongest ties, with what each did in a year. Pointing at a row reads it on the orbit. */
function Changes({ ties }: { ties: readonly (OrbitCompany & { item: Connection })[] }) {
  const { zones, setActive } = useOrbitFocus()
  return (
    <ul className={styles.rows} onPointerLeave={() => setActive(null)}>
      {ties.map((tie) => {
        const { change } = tie.item
        const row = (
          <>
            <i style={hueStyle(zones, tie.zoneId)} aria-hidden="true" />
            <span>{tie.item.name}</span>
            {change ? <strong data-tone={changeTone(change.value, change.tone)}>{formatInstrumentChange(change)}</strong> : null}
          </>
        )
        return (
          <li key={tie.symbol} onPointerEnter={(event) => { if (event.pointerType === 'mouse') setActive(tie.symbol) }}>
            {tie.href ? <Link prefetch={false} href={tie.href}>{row}</Link> : <p>{row}</p>}
          </li>
        )
      })}
    </ul>
  )
}
