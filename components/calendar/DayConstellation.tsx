'use client'

import { useState } from 'react'
import { Paths } from '@/components/calendar/Sky'
import type { BoardEvent } from '@/lib/calendar-board'
import type { DaySky, SkyShape } from '@/lib/calendar-sky'
import { cn } from '@/lib/utils'
import styles from './CalendarWeek.module.css'

/** The open day: a circle large enough to carry a name can be pressed, and lights its row. */
export default function DayConstellation({ sky, shape, lit, onPick }: { sky: DaySky; shape: SkyShape; lit: string | null; onPick: (event: BoardEvent) => void }) {
  // Only a mouse can ask who a circle is without pressing it.
  const [pointed, setPointed] = useState<string | null>(null)
  const tip = sky.nodes.find((node) => node.event.id === pointed && node.lines.join(' ') !== node.event.name)
  const half = tip ? tip.event.name.length * 3.6 + 9 : 0
  return (
    <svg className={cn(styles.sky, styles.daySky)} data-shape={shape} viewBox={`0 0 ${sky.width} ${sky.height}`} aria-hidden="true">
      <Paths paths={sky.paths} />
      {sky.nodes.map(({ event, x, y, r, font, lines }) => (
        <g key={event.id} className={styles.node} data-sector={event.sector ?? undefined} data-own={event.own || undefined} data-lit={lit === event.id || undefined} data-node={event.symbol ?? undefined} data-hollow={event.kind === 'dividends' || undefined} onClick={() => onPick(event)} onPointerEnter={(pointer) => { if (pointer.pointerType === 'mouse') setPointed(event.id) }} onPointerLeave={() => setPointed(null)}>
          <circle className={styles.reach} cx={x} cy={y} r={Math.max(r, 13)} />
          <circle cx={x} cy={y} r={r} />
          {lines.map((line, index) => (
            <text key={line} x={x} y={(y + font * 0.35 + (index - (lines.length - 1) / 2) * font * 1.1).toFixed(1)} fontSize={font}>{line}</text>
          ))}
        </g>
      ))}
      {tip ? (
        <g className={styles.tip} transform={`translate(${Math.min(Math.max(tip.x, half), sky.width - half)} ${Math.max(tip.y - tip.r - 16, 12)})`}>
          <rect x={-half} y={-12} width={half * 2} height={24} rx={4} />
          <text y={4.5} fontSize={13}>{tip.event.name}</text>
        </g>
      ) : null}
    </svg>
  )
}
