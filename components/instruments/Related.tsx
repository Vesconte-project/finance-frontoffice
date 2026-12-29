'use client'

import Link from 'next/link'
import { OrbitFocusProvider, OrbitReading, hueStyle, useOrbitFocus, type OrbitCompany, type OrbitZone } from '@/components/atlas/OrbitFocus'
import RelationshipOrbit from '@/components/atlas/RelationshipOrbit'
import ResearchChapter, { ChapterCard } from '@/components/stocks/research/ResearchChapter'
import { changeTone, formatInstrumentChange } from '@/lib/instruments/format'
import { hueOf } from '@/lib/instruments/hues'
import { doubtWords, LUCK_IS, shortDoubt } from '@/lib/instruments/links'
import { closestFirst, relatedGroups } from '@/lib/instruments/related'
import type { Connection } from '@/lib/instruments/view'
import LastYear from './LastYear'
import LinkFigures from './LinkFigures'
import styles from './Related.module.css'

/** Rows beside the orbit, as many as stand by its side. The others are read on it. */
const LISTED = 8

/**
 * One kind of thing by how closely it moves with the instrument: the orbit of a company's
 * Relationships, with countries by part of the world or companies by industry. Beside it, the
 * one being read and the closest ones.
 *
 * It is a page's own chapter. Give it one kind only: what belongs to the instrument itself has
 * its own chapter. A connection without a measured `link` is not drawn.
 *
 * Usage: `<Related label="Related countries" name="Portugal" line={lastYear} connections={countries} />`
 */
export default function Related({ label, name, said = name, line, connections, counted: of, each = 'Weeks', note }: {
  /** What is around the centre: "Related countries". */
  label: string
  /** The centre: "Portugal", "Oil". */
  name: string
  /** The same within a sentence: "oil". */
  said?: string
  /** Its own last 12 months, drawn faint behind the line of what is being read. */
  line?: Connection['mini']
  connections: readonly Connection[]
  /** What the subject's own change counts: "without dividends". One of the others that counts something else says so. */
  counted?: string
  /** What its links count: changes from month to month for a yield. */
  each?: 'Weeks' | 'Months'
  /** What the wheel leaves out, and why. */
  note?: string
}) {
  const groups = relatedGroups(connections)
  if (!groups.length) return null
  // "price, in euros": what every change of the list is counted in, where it is not the page's own money.
  const counted = of ?? connections[0].change?.basis?.split(', ')[1]
  const zones: Record<string, OrbitZone> = Object.fromEntries(groups.map(({ key }) => [key, { label: key, hue: hueOf(key) }]))
  const ties = groups.flatMap(({ key, items }) => items.map((item): OrbitCompany & { item: Connection } => ({
    // A code opens by its code, a word cut short by its whole name.
    item, symbol: item.short ?? item.name, said: /[a-z]/.test(item.short ?? '') ? item.name : undefined, name: item.short && item.short !== item.name ? item.name : null, zoneId: key, correlation: Math.abs(item.link!.value), opposite: item.link!.value < 0, href: item.href ?? null, basis: item.basis,
    detail: <><p className={styles.doubt}>{doubtWords(item.link!)}</p><LastYear name={item.name} mini={item.mini} change={item.change} behind={line ? { name, mini: line } : undefined} /></>,
  }))).sort((a, b) => b.correlation - a.correlation), against = ties.some((tie) => tie.opposite)
  return (
    <OrbitFocusProvider symbol={name} zoneId="" zones={zones} ties={ties} rest={ties[0].symbol}>
      <ResearchChapter
        id="related"
        label={label}
        aside={(
          <>
            <OrbitReading variant="aside" />
            <ChapterCard title="Closest" meta={counted ? `12 months, ${counted}` : '12 months'}><Closest ties={ties.slice(0, LISTED)} counted={of} /><p className={styles.doubt}>{LUCK_IS}</p></ChapterCard>
          </>
        )}
      >
        <RelationshipOrbit
          zoneOrder={groups.map(({ key }) => key)} hidden={0} signUpHref="" signInHref="" scale="even" keyed
          description={`${name} at the centre. The closer one sits, the more it moves with ${said}, from 0 to 1.${against ? ' A hollow ball moves against it.' : ''}`}
        />
        <p className={styles.keys}>
          {against ? <><span><i />Moves with {said}</span><span><i data-opposite="" />Moves against {said}</span><span>Nearer is stronger</span></> : <span>The nearer, the more it moves with {said}</span>}
          {note ? <span>{note}</span> : null}
        </p>
        <LinkFigures caption={`Links with ${said}`} each={each} rows={closestFirst(connections).map(({ key, name: label, link }) => ({ key, name: label, link: link! }))} />
      </ResearchChapter>
    </OrbitFocusProvider>
  )
}

/** The strongest ties, with what each did in a year. Pointing at a row reads it on the orbit. */
function Closest({ ties, counted }: { ties: readonly (OrbitCompany & { item: Connection })[]; counted?: string }) {
  const { zones, setActive } = useOrbitFocus()
  return (
    <ul className={styles.rows} onPointerLeave={() => setActive(null)}>
      {ties.map((tie) => {
        const { change } = tie.item, other = [counted && change?.basis && !change.basis.endsWith(counted) ? change.basis : null, change?.late].filter(Boolean).join(', ')
        const row = (
          <>
            <i style={hueStyle(zones, tie.zoneId)} data-opposite={tie.opposite || undefined} aria-hidden="true" />
            <span>{tie.item.name}<small>{shortDoubt(tie.item.link!)}</small>{other ? <small>{other}</small> : null}</span>
            {change ? <strong data-tone={changeTone(formatInstrumentChange(change), change.tone)}>{formatInstrumentChange(change)}</strong> : null}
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
