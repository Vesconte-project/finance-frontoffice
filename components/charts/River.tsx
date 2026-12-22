'use client'

import { useMemo, useRef, useState, type KeyboardEvent } from 'react'
import Link from 'next/link'
import ChartContainer from '@/components/charts/ChartContainer'
import MissingValue from '@/components/ui/MissingValue'
import type { InstrumentUnit, RiverFlow, RiverNode, RiverStage } from '@/lib/instruments/charts'
import { formatInstrumentValue } from '@/lib/instruments/format'
import { bandPath, litThrough, riverLayout } from '@/lib/instruments/parts'
import styles from './River.module.css'

const SHORT = 5

/**
 * One amount followed through its stages: from a fund to its companies, their sectors, the
 * countries they earn in and the currencies of those countries. Bands are to scale.
 *
 * Choosing a node lights every path through it, end to end, and each other node then writes
 * how much of it is on those paths. Hover shows the same before choosing; Escape or a second
 * press clears it. The chosen node's own page is linked above the chart. `start` is lit on load,
 * so the drawing opens with one path to read. On a phone that line stays in reach while the lists scroll.
 *
 * Phone: the stages one under the other, each a list with bars. A choice keeps only the rows
 * on its paths, so the whole answer fits near one screen; bands between columns 80 px apart
 * could not carry a name.
 *
 * Usage: `<River ariaLabel="Where each $100 goes" unit={{ kind: 'money', currency: 'USD' }} stages={stages} nodes={nodes} flows={flows} />`
 */
export default function River({ stages, nodes, flows, unit, ariaLabel, start, height = 'clamp(30rem, 26rem + 8vw, 36rem)' }: {
  /** Three to five, in order. */
  stages: readonly RiverStage[]
  /** At most about 14 in one stage. In drawing order within it: neighbours that flow to the same place cross less. */
  nodes: readonly RiverNode[]
  /** Whole paths, not pairs: only they can say what runs from one end to the other. */
  flows: readonly RiverFlow[]
  unit: InstrumentUnit
  ariaLabel: string
  /** The node lit when it opens. */
  start?: string
  height?: string
}) {
  const [chosen, setChosen] = useState<string | null>(start ?? null)
  const [hovered, setHovered] = useState<string | null>(null)
  const [full, setFull] = useState<readonly string[]>([])
  const labels = useRef(new Map<string, HTMLButtonElement | null>())
  const shown = hovered ?? chosen
  const lit = useMemo(() => (shown ? litThrough(flows, shown) : null), [flows, shown])
  if (nodes.length === 0 || flows.length === 0) return <MissingValue variant="label" subject={ariaLabel} reason="Not known" />

  const text = (value: number) => formatInstrumentValue(value, unit)
  const node = nodes.find((item) => item.key === chosen)
  const columns = stages.map((stage) => ({ stage, items: nodes.filter((item) => item.stage === stage.key) }))
  const choose = (key: string) => setChosen((current) => (current === key ? null : key))
  const spoken = (item: RiverNode) => {
    const part = lit?.nodes.get(item.key)
    return `${item.name}, ${lit && shown !== item.key ? `${part ? text(part) : 'none'} of ${text(item.value)}` : text(item.value)}`
  }

  // Up and down walk a stage, left and right cross to the nearest node of the next one.
  const onKeyDown = (event: KeyboardEvent, stage: number, order: number) => {
    if (event.key === 'Escape') { setChosen(null); setHovered(null); return }
    const [toStage, toOrder] = { ArrowUp: [stage, order - 1], ArrowDown: [stage, order + 1], ArrowLeft: [stage - 1, null], ArrowRight: [stage + 1, null] }[event.key] ?? [null, null]
    const items = toStage === null ? undefined : columns[toStage]?.items
    if (!items) return
    event.preventDefault()
    const near = toOrder ?? Math.round((order / Math.max(1, columns[stage].items.length - 1)) * (items.length - 1))
    labels.current.get(items[Math.max(0, Math.min(items.length - 1, near))].key)?.focus()
  }

  return (
    <div className={styles.root} data-river={chosen ?? ''}>
      <div className={styles.chosen} role="status">
        {node ? (
          <>
            <strong>{node.name}</strong>
            <span>{text(node.value)}</span>
            {node.href ? <Link prefetch={false} href={node.href} aria-label={`Open ${node.name}`}>Open</Link> : null}
            <button type="button" onClick={() => setChosen(null)}>Clear</button>
          </>
        ) : <span className={styles.hint}>Choose a name to follow it</span>}
      </div>

      <div className={styles.wide} role="group" aria-label={ariaLabel}>
        <div className={styles.plot} style={{ height }}>
          <ChartContainer className={styles.container} loadingText="">
            {({ width, height: tall }) => {
              // The last stage's names stand right of it, so the drawing stops short of the edge.
              const names = Math.max(...(columns.at(-1)?.items.map((item) => item.name.length * 7.2 + 64) ?? [0]))
              const map = riverLayout(stages.map((stage) => stage.key), nodes, flows, { x: 0, y: 30, width: width - names, height: tall - 34 })
              return (
                <>
                  {stages.map((stage, index) => (
                    <p key={stage.key} className={styles.head} style={{ left: (index / Math.max(1, stages.length - 1)) * (width - names - 10) }}>{stage.name}{stage.note ? <span>{stage.note}</span> : null}</p>
                  ))}
                  <svg width={width} height={tall} className={styles.svg} aria-hidden="true">
                    <defs>
                      <pattern id="river-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                        <rect width="6" height="6" className={styles.hatchBack} /><line x1="0" x2="0" y1="0" y2="6" className={styles.hatchLine} />
                      </pattern>
                    </defs>
                    {map.bands.map((band) => <path key={band.key} d={bandPath(band, band.thick)} className={styles.band} data-dim={lit ? 'true' : undefined} />)}
                    {lit ? map.bands.map((band) => {
                      const part = lit.bands.get(band.key)
                      return part ? <path key={band.key} d={bandPath(band, part * map.scale)} className={styles.lit} /> : null
                    }) : null}
                    {nodes.map((item) => {
                      const box = map.boxes.get(item.key)
                      return box ? <rect key={item.key} x={box.x} y={box.y} width={box.width} height={Math.max(1.5, box.height)} className={styles.node} data-kind={item.kind} data-off={lit && !lit.nodes.has(item.key) ? 'true' : undefined} /> : null
                    })}
                  </svg>
                  {columns.map(({ items }, stage) => items.map((item, order) => {
                    const box = map.boxes.get(item.key)
                    if (!box) return null
                    const part = lit?.nodes.get(item.key)
                    return (
                      <button
                        key={item.key}
                        ref={(element) => { labels.current.set(item.key, element) }}
                        type="button"
                        className={styles.label}
                        style={{ left: box.x + box.width, top: box.y + box.height / 2, maxWidth: stage < stages.length - 1 ? (width - names) / (stages.length - 1) - 16 : names - box.width }}
                        aria-pressed={chosen === item.key}
                        aria-label={spoken(item)}
                        tabIndex={(chosen ?? nodes[0].key) === item.key ? 0 : -1}
                        data-off={lit && !part ? 'true' : undefined}
                        onClick={() => choose(item.key)}
                        onKeyDown={(event) => onKeyDown(event, stage, order)}
                        onPointerEnter={(event) => { if (event.pointerType === 'mouse') setHovered(item.key) }}
                        onPointerLeave={() => setHovered(null)}
                      >
                        <span>{item.name}</span>
                        <strong>{part ? text(part) : text(item.value)}</strong>
                      </button>
                    )
                  }))}
                </>
              )
            }}
          </ChartContainer>
        </div>
      </div>

      <ol className={styles.phone} aria-label={ariaLabel}>
        {columns.map(({ stage, items }) => {
          const most = Math.max(...items.map((item) => item.value))
          const touched = [...(node && lit ? items.filter((item) => lit.nodes.has(item.key)) : items)].sort((a, b) => Number(Boolean(a.kind)) - Number(Boolean(b.kind)) || (node && lit ? lit.nodes.get(b.key)! - lit.nodes.get(a.key)! : b.value - a.value))
          const open = full.includes(stage.key) || touched.length <= SHORT + 1
          return (
            <li key={stage.key}>
              <h4 className={styles.stage}>{stage.name}{stage.note ? <span>{stage.note}</span> : null}</h4>
              <ul>
                {(open ? touched : touched.slice(0, SHORT)).map((item) => {
                  const part = node ? lit?.nodes.get(item.key) : undefined
                  return (
                    <li key={item.key}>
                      <button type="button" className={styles.row} aria-pressed={chosen === item.key} onClick={() => choose(item.key)}>
                        <span className={styles.rowName}>{item.name}</span>
                        <span className={styles.rowValue}>{part !== undefined && part < item.value ? `${text(part)} of ${text(item.value)}` : text(item.value)}</span>
                        <span className={styles.track} aria-hidden="true">
                          <i className={styles.bar} data-kind={item.kind} data-dim={node ? 'true' : undefined} style={{ width: `${(item.value / most) * 100}%` }} />
                          {part !== undefined ? <i className={styles.barLit} style={{ width: `${(part / most) * 100}%` }} /> : null}
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
              {open ? null : <button type="button" className={styles.more} onClick={() => setFull([...full, stage.key])}>Show all {touched.length}</button>}
            </li>
          )
        })}
      </ol>
    </div>
  )
}
