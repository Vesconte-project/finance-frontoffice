'use client'

import Link from 'next/link'
import { useRef, useState } from 'react'
import MissingValue from '@/components/ui/MissingValue'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import MiniLine from '@/components/instruments/MiniLine'
import { changeTone, formatInstrumentChange, formatSignedInstrumentValue } from '@/lib/instruments/format'
import { INSTRUMENT_KINDS } from '@/lib/instruments/kinds'
import { kindsOf, relatedField, type RelatedShape } from '@/lib/instruments/related'
import type { Connection } from '@/lib/instruments/view'
import styles from './Related.module.css'

const SHAPES: readonly RelatedShape[] = ['field', 'band', 'phone']

/**
 * The instruments tied to this one, as a constellation: size is the strength of the tie, colour
 * the kind of thing. Each circle opens its page; the card beside it (under it when narrow) says
 * how the one being pointed at is tied. A first touch reads a circle, the second opens it.
 *
 * Goes near the end of a page, in a `ResearchChapter` called "Related". A connection without a
 * `tie` or a `basis` is not drawn.
 *
 * Usage: `<Related name="Portugal" connections={connections} />`
 */
export default function Related({ name, connections }: { name: string; connections: readonly Connection[] }) {
  const fields = SHAPES.map((shape) => ({ shape, field: relatedField(connections, shape) }))
  const nodes = fields[0].field.nodes
  const [chosen, setChosen] = useState<string | null>(null)
  // Whether the touch in progress only reads: it landed on a circle that was not being read.
  const reads = useRef(false)
  if (nodes.length === 0) return null
  const lit = (nodes.find((node) => node.item.key === chosen) ?? nodes[0]).item
  return (
    <InstrumentPanel>
      <div className={styles.root}>
        <div className={styles.side}>
          <ul className={styles.keys} aria-label="Kinds">
            {kindsOf(fields[0].field).map((kind) => <li key={kind} data-kind={kind}><i aria-hidden="true" />{INSTRUMENT_KINDS[kind].label}</li>)}
          </ul>
          {fields.map(({ shape, field }) => (
            <svg key={shape} className={styles.field} data-shape={shape} viewBox={`0 0 ${field.width} ${field.height}`} role="group" aria-label={`Related to ${name}`}>
              {field.nodes.map(({ item, x, y, r, font, lines, under }) => {
                const top = under ? y + r + 5 + font * 0.8 : y + font * 0.35 - ((lines.length - 1) / 2) * font * 1.15
                const drawing = (
                  <>
                    <circle className={styles.reach} cx={x} cy={y} r={Math.max(r, 24)} />
                    <circle cx={x} cy={y} r={r} />
                    {lines.map((line, index) => <text key={line} x={x} y={(top + index * font * 1.15).toFixed(1)} fontSize={font}>{line}</text>)}
                  </>
                )
                const shared = {
                  className: styles.node, 'data-kind': item.kind, 'data-lit': lit.key === item.key || undefined, 'aria-label': `${item.name}, ${item.basis}`,
                  onPointerEnter: (event: React.PointerEvent) => { if (event.pointerType === 'mouse') setChosen(item.key) },
                  onPointerDown: (event: React.PointerEvent) => { reads.current = event.pointerType === 'touch' && lit.key !== item.key; setChosen(item.key) },
                }
                return item.href ? (
                  <Link key={item.key} prefetch={false} href={item.href} {...shared} onFocus={() => setChosen(item.key)} onClick={(event) => { if (reads.current) event.preventDefault(); reads.current = false }}>{drawing}</Link>
                ) : <g key={item.key} {...shared}>{drawing}</g>
              })}
            </svg>
          ))}
          <p className={styles.size}><svg viewBox="0 0 44 18" aria-hidden="true"><circle cx="5" cy="13" r="4" /><circle cx="19" cy="10.5" r="6.5" /><circle cx="35" cy="9" r="8" /></svg>How closely it moved with {name}, 1 year</p>
        </div>
        <Card item={lit} />
      </div>
    </InstrumentPanel>
  )
}

function Card({ item }: { item: Connection }) {
  const { tie = 0, change, mini, href } = item
  return (
    <div className={styles.card} data-kind={item.kind} aria-live="polite">
      <p className={styles.kind}><i aria-hidden="true" />{INSTRUMENT_KINDS[item.kind].label}</p>
      <p className={styles.name}>{item.name}</p>
      <p className={styles.basis}>{item.basis.replace(/^./, (letter) => letter.toUpperCase())}</p>
      {mini ? <MiniLine values={mini} className={styles.line} /> : null}
      <dl className={styles.facts}>
        {change ? <div><dt>{change.period.replace(/^./, (letter) => letter.toUpperCase())}</dt><dd data-tone={changeTone(change.value, change.tone)}>{formatInstrumentChange(change)}</dd></div> : <div><dt>In 1 year</dt><dd><MissingValue variant="label" reason="Not connected" /></dd></div>}
        <div><dt>{tie < 0 ? 'Moved opposite' : 'Moved together'}</dt><dd>{formatSignedInstrumentValue(tie, { kind: 'index', decimals: 1 })}</dd></div>
      </dl>
      {href ? <Link prefetch={false} href={href} className={styles.open}>Open page</Link> : null}
    </div>
  )
}
