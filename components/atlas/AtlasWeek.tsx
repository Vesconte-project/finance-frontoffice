'use client'

import type { ReactNode } from 'react'
import type { AtlasBundle, AtlasNode, AtlasZone } from '@/lib/atlas-model'
import { linkText, topLinks } from '@/lib/atlas-panels'
import { zoneColor } from './atlas-canvas'
import base from './AtlasExplorer.module.css'
import styles from './AtlasPro.module.css'

/** The six companies most others move with, beyond the market: the deepest wells. Nothing signed out. */
export function MostConnected({ hubs, onCompany }: { hubs: AtlasNode[]; onCompany: (symbol: string) => void }) {
  if (!hubs.length) return null
  return (
    <div className={styles.hubs}>
      <h3 className={base.panelHeading} title="The companies the most others move with, beyond the market: the deepest wells on the map">Most connected</h3>
      <ul aria-label="Most connected companies">
        {hubs.map((node) => (
          <li key={node.symbol}><button type="button" onClick={() => onCompany(node.symbol)} title={node.name ?? undefined}>{node.symbol}</button></li>
        ))}
      </ul>
    </div>
  )
}

/**
 * The region pairs with the most strong ties: count and average correlation, a bar by count.
 * Selecting one opens the larger region, whose five strongest bundles include it.
 */
export function StrongestLinks({ bundles, zones, hues, dark, limit, onZone, onHoverZone }: {
  bundles: AtlasBundle[]
  zones: AtlasZone[]
  hues: ReadonlyMap<string, number>
  dark: boolean
  limit: number
  onZone: (zone: AtlasZone) => void
  onHoverZone: (zoneId: string | null) => void
}) {
  const byId = new Map(zones.map((zone) => [zone.zoneId, zone]))
  const links = topLinks(bundles, limit)
  if (!links.length) return null
  const max = links[0].tieCount
  const name = (zone: AtlasZone) => (
    <span className={styles.linkName}><i style={{ background: zoneColor(hues.get(zone.zoneId) ?? 200, dark) }} aria-hidden="true" />{zone.label.replace(/_/g, ' ')}</span>
  )
  return (
    <ul className={styles.linkList} aria-label="Strongest links" onPointerLeave={() => onHoverZone(null)}>
      {links.map((bundle) => {
        const a = byId.get(bundle.zoneA)
        const b = byId.get(bundle.zoneB)
        if (!a || !b) return null
        const focus = a.memberCount >= b.memberCount ? a : b
        const text = linkText(bundle.tieCount, bundle.meanCorrelation)
        return (
          <li key={`${bundle.zoneA}|${bundle.zoneB}`} onPointerEnter={() => onHoverZone(focus.zoneId)}>
            <button type="button" className={styles.linkRow} onClick={() => onZone(focus)} aria-label={`${a.label.replace(/_/g, ' ')} and ${b.label.replace(/_/g, ' ')}: ${text}`}>
              <span className={styles.linkPair}>{name(a)}<span aria-hidden="true">↔</span>{name(b)}</span>
              <span className={styles.linkCount}>{text}</span>
              <span className={styles.bar} aria-hidden="true"><b style={{ width: `${Math.round((bundle.tieCount / max) * 100)}%` }} /></span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

/**
 * Review alternative B: the details panel at rest shows the week. Its regions as the strip, its five
 * strongest links and its most connected companies; selecting any of them opens its details.
 */
export default function AtlasWeek({ strip, links, hubs }: { strip: ReactNode; links: ReactNode; hubs: ReactNode }) {
  return (
    <div>
      <h2 className={base.panelTitle}>This week</h2>
      {strip}
      {links ? (
        <>
          <h3 className={base.panelHeading}>Strongest links</h3>
          {links}
        </>
      ) : null}
      {hubs}
    </div>
  )
}
