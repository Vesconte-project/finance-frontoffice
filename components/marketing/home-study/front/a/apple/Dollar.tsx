'use client'

import { useState, type CSSProperties, type ReactNode } from 'react'
import BrowserWindow from '../../../window/BrowserWindow'
import Play from '../Play'
import scene from '../Scene.module.css'
import styles from './Apple.module.css'
import { draw, NARROW, PARTS, roleOf, WIDE, type Part, type Shape } from './flow'

function Flow({ shape, chosen, onChoose, className }: { shape: Shape; chosen: Part; onChoose: (part: Part) => void; className: string }) {
  const { nodes, bands } = draw(shape)
  return (
    <div className={`${styles.flow} ${className}`} style={{ maxWidth: shape.width, height: shape.height }}>
      <svg viewBox={`0 0 ${shape.width} ${shape.height}`} preserveAspectRatio="none" aria-hidden="true">
        {bands.map(({ part, d }) => <path key={part} d={d} data-role={roleOf(part)} />)}
        {nodes.map(({ part, x, y, high }) => <rect key={part} x={x} y={y} width={shape.bar} height={high} data-role={roleOf(part)} data-chosen={part === chosen ? '' : undefined} />)}
      </svg>
      {nodes.map(({ part, x, y, high }) => (
        <button key={part} type="button" aria-pressed={part === chosen} data-part={part} onClick={() => onChoose(part)} style={{ left: `${(100 * (x + shape.bar + 4)) / shape.width}%`, top: Math.max(22, y + high / 2) }}>
          <span>{PARTS[part].name}</span>
          <b>{PARTS[part].short}</b>
        </button>
      ))}
    </div>
  )
}

/**
 * The ring is one dollar of Apple's sales, and the page in the window says where it goes. The part that is chosen there is
 * the part of the place that is there: the rest is only drawn. It begins whole, and loses each cost in turn.
 */
export default function Dollar({ id, head, drawn, seen, credit }: { id: string; head: ReactNode; drawn: ReactNode; seen: ReactNode; credit: ReactNode }) {
  const [chosen, choose] = useState<Part>('netIncome')
  const { name, amount, share, what } = PARTS[chosen]
  return (
    <Play className={`${scene.scene} ${styles.scene}`} aria-labelledby={id} data-chosen={chosen} start={0.66} lasts={3600} style={{ '--ring-part': `${Math.min(360, share * 3.6)}deg` } as CSSProperties}>
      <div className={scene.stage}>
        {head}
        <div className={styles.place}>
          <div className={styles.plan}>
            {drawn}
            <div className={styles.seen}>{seen}</div>
          </div>
          <i className={styles.start} data-start />
        </div>
        <div className={`${scene.window} ${styles.window}`}>
          <BrowserWindow address="/stocks/AAPL/financials" width={558} height={450} alt="Apple’s page: where each dollar of sales goes" className={scene.browser}>
            <div className={styles.page}>
              <p className={styles.company}><b>Apple</b> <span>AAPL</span> <span>FY2026</span></p>
              <h3>Where each dollar of sales goes</h3>
              <Flow shape={WIDE} chosen={chosen} onChoose={choose} className={styles.wide} />
              <Flow shape={NARROW} chosen={chosen} onChoose={choose} className={styles.narrow} />
              <p className={styles.said} aria-live="polite"><strong>{amount}</strong> <span><b>{name}, {share}% of sales.</b> {what}</span></p>
            </div>
          </BrowserWindow>
          <i className={`${scene.line} ${styles.out}`} />
          <i className={`${scene.line} ${styles.up}`} />
          <i className={`${scene.line} ${styles.across}`} />
        </div>
      </div>
      {credit}
    </Play>
  )
}
