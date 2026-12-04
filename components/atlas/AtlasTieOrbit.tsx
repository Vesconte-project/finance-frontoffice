'use client'

import { useId, useMemo, type CSSProperties } from 'react'
import { orbitGeometry } from '@/lib/relationship-orbit'
import type { AtlasNeighbour } from '@/lib/atlas-model'
import styles from './RelationshipOrbit.module.css'

/** The panel's orbit is narrower than the company page's: one square-ish box, tickers beside the balls. */
const BOX = { width: 600, height: 540 }

/**
 * Signed out, a company's ties in the details panel, in the company page's orbit
 * language (`RelationshipOrbit`): the five strongest as served, each a ball in
 * its region's colour, closer the stronger; the rest share one hatched, locked
 * sector built from their count alone, with the count written on it.
 */
export default function AtlasTieOrbit({ symbol, zoneId, ties, hidden, zoneOrder, hues }: {
  symbol: string
  zoneId: string
  ties: readonly AtlasNeighbour[]
  hidden: number
  zoneOrder: readonly string[]
  hues: ReadonlyMap<string, number>
}) {
  const patternId = `${useId().replace(/[^a-zA-Z0-9_-]/g, '')}-hatch`
  const geometry = useMemo(() => orbitGeometry({
    zoneId,
    ties: ties.map((tie) => ({ symbol: tie.symbol, zoneId: tie.zoneId, correlation: tie.correlation })),
    hidden,
    zoneOrder,
  }, BOX), [hidden, ties, zoneId, zoneOrder])
  const { centre, core } = geometry
  const origin = { transformOrigin: `${centre.x}px ${centre.y}px` } as CSSProperties
  const hue = (id: string | null) => ({ '--h': id ? hues.get(id) ?? 210 : 210 }) as CSSProperties
  const locked = geometry.sectors.find((sector) => sector.zoneId === null)
  // Only as tall as what is drawn: the outer ring, the balls and the labels around it, with a margin.
  const outer = Math.max(core, ...geometry.rings.map((ring) => ring.radius), ...geometry.sectors.map((sector) => Math.hypot(sector.label.x - centre.x, sector.label.y - centre.y)))
  const ys = [centre.y - outer, centre.y + outer, ...geometry.nodes.flatMap((node) => [node.y - node.radius - 12, node.y + node.radius + 12])]
  const top = Math.max(0, Math.floor(Math.min(...ys) - 18))
  const bottom = Math.min(BOX.height, Math.ceil(Math.max(...ys) + 18))
  return (
    <svg
      className={styles.panelOrbit}
      viewBox={`0 ${top} ${BOX.width} ${bottom - top}`}
      role="img"
      aria-label={`${symbol} at the centre, its ${ties.length} strongest ties around it by region, the closer the stronger.${hidden ? ` ${hidden} more are locked.` : ''}`}
      data-atlas-tie-orbit=""
    >
      <defs>
        <pattern id={patternId} width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="9" className={styles.hatch} />
        </pattern>
      </defs>
      {geometry.rings.map((ring) => <circle key={ring.value} cx={centre.x} cy={centre.y} r={ring.radius} className={styles.ring} />)}
      {geometry.sectors.map((sector, index) => (
        <g key={sector.zoneId ?? 'locked'} className={sector.zoneId ? styles.zoned : styles.lockedSector} style={hue(sector.zoneId)}
          data-own={sector.zoneId === zoneId ? 'true' : undefined}>
          <path d={sector.path} className={styles.sector} style={{ animationDelay: `${index * 60}ms`, ...(sector.zoneId ? {} : { fill: `url(#${patternId})` }) }} />
          <path d={sector.arc} className={styles.coast} />
        </g>
      ))}
      {geometry.ghosts.map((ghost, index) => (
        <g key={`ghost-${index}`} className={styles.ghost} style={{ ...origin, '--i': index + geometry.nodes.length } as CSSProperties}>
          <line x1={centre.x} y1={centre.y} x2={ghost.x} y2={ghost.y} className={styles.ghostLine} />
          <circle cx={ghost.x} cy={ghost.y} r={ghost.radius} className={styles.ghostBall} />
        </g>
      ))}
      {geometry.nodes.map((node, index) => {
        const cos = Math.cos(node.angle)
        const anchor = cos > 0.3 ? 'start' : cos < -0.3 ? 'end' : 'middle'
        const away = node.radius + 12
        return (
          <g key={node.symbol} className={`${styles.tie} ${styles.zoned}`} style={{ ...origin, ...hue(node.zoneId), '--i': index } as CSSProperties}>
            <line x1={node.from.x} y1={node.from.y} x2={node.x} y2={node.y} className={styles.line}
              style={{ strokeWidth: 1 + node.strength * 3, '--o': 0.3 + node.strength * 0.6 } as CSSProperties} />
            <circle cx={node.x} cy={node.y} r={node.radius} className={styles.ball} />
            <circle cx={node.x - node.radius * 0.32} cy={node.y - node.radius * 0.36} r={node.radius * 0.36} className={styles.shine} />
            <text x={node.x + Math.cos(node.angle) * away} y={node.y + Math.sin(node.angle) * away} textAnchor={anchor} dominantBaseline="middle" className={styles.panelTicker}>
              {node.symbol}
            </text>
          </g>
        )
      })}
      <circle cx={centre.x} cy={centre.y} r={core + 10} className={styles.halo} style={origin} />
      <circle cx={centre.x} cy={centre.y} r={core} className={styles.core} />
      <circle cx={centre.x - core * 0.32} cy={centre.y - core * 0.36} r={core * 0.34} className={styles.shine} />
      {locked && hidden > 0 ? (
        <text x={locked.label.x} y={locked.label.y} textAnchor={locked.label.anchor} dominantBaseline="middle" className={styles.panelLocked}>
          {`+${hidden} locked`}
        </text>
      ) : null}
    </svg>
  )
}
