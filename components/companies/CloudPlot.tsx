'use client'

import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { axisLabels, type Cloud, type OwnDots } from '@/lib/companies/cloud'
import type { FigureKey } from '@/lib/companies/contract'
import { cn } from '@/lib/utils'
import { drawCloud, type Box, type OwnPaint, type Tone } from './draw-cloud'
import type { DrawnCloud } from './fly-clouds'
import { useDrawing } from './shared'
import styles from './CloudPlot.module.css'

/** The width of one character of a scale, in the size it is written on a small and on a large cloud. */
const CHARACTER = { small: 6.1, large: 6.4 } as const

/** The reader's own companies in a cloud: the room they keep free, and what they wear. */
export type OwnInCloud = { dots: OwnDots; paint: OwnPaint }
type Label = { left: number; mark: number; text: string; middle?: true }

const boxOf = (element: HTMLElement): Box => {
  const { width, height } = element.getBoundingClientRect()
  return { width: Math.floor(width), height: Math.floor(height) }
}

const scaleLabels = ({ ticks }: Cloud, width: number, character: number) => axisLabels(ticks, width, character)

/**
 * One figure as a cloud: a dot for each company that has it, at its value, with the scale under it.
 * Decorative to assistive technology: the numbers are in the rows and the open company.
 */
export default function CloudPlot({
  figure,
  together,
  tone,
  lit = null,
  mark = null,
  rises = false,
  scale = 'large',
  own = null,
  labelsOf = scaleLabels,
  onDrawn,
  className,
  children,
}: {
  figure: FigureKey
  /** The figures drawn beside it: their clouds share one size of dot. */
  together?: readonly FigureKey[]
  tone: Tone
  /** What it wears instead while the pointer is over it. It leaves at once, and arrives as any other tone. */
  lit?: Tone | null
  /** The company ringed in it, by its place in the list. */
  mark?: number | null
  /** The first time it is drawn its dots leave the line. */
  rises?: boolean
  scale?: keyof typeof CHARACTER | 'none'
  /** Neither this nor `labelsOf` may be another one on every draw. */
  own?: OwnInCloud | null
  labelsOf?: (cloud: Cloud, width: number, character: number) => readonly Label[]
  onDrawn?: (drawn: DrawnCloud | null) => void
  className?: string
  /** What stands over the dots, in their place. */
  children?: ReactNode
}) {
  const { catalogue, ink, still } = useDrawing()
  const plotRef = useRef<HTMLSpanElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [box, setBox] = useState<Box | null>(null)
  const wornRef = useRef<{ tone: Tone; lit: Tone | null } | null>(null)

  useLayoutEffect(() => {
    const plot = plotRef.current
    if (!plot) return
    const measure = () => {
      const next = boxOf(plot)
      setBox((known) => (known?.width === next.width && known.height === next.height ? known : next))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(plot)
    return () => observer.disconnect()
  }, [])

  const cloud = useMemo(
    () => (box && box.width > 0 && box.height > 0 ? catalogue.clouds.cloud(figure, box.width, box.height, together, own?.dots) : null),
    [box, catalogue, figure, own, together],
  )

  useLayoutEffect(() => {
    const canvas = canvasRef.current
    const plot = plotRef.current
    if (!cloud || !box || !canvas || !plot) return
    const wore = wornRef.current
    wornRef.current = { tone, lit }
    const from = wore && (wore.lit ?? wore.tone)
    const to = lit ?? tone
    const pointerLeft = wore?.lit && !lit && wore.tone === tone
    const motion = still || pointerLeft || from === to ? null : from ? { kind: 'sweep' as const, from } : rises ? { kind: 'rise' as const } : null
    const stop = drawCloud(canvas, { cloud, own: own?.paint, box, ink, tone: to, motion })
    onDrawn?.({ plot, cloud, paint: tone(0), own: own?.paint })
    return () => {
      stop()
      onDrawn?.(null)
    }
  }, [box, cloud, ink, lit, onDrawn, own, rises, still, tone])

  const seat = mark === null ? undefined : cloud?.seats.get(mark)
  const labels = useMemo(
    () => (cloud && box && scale !== 'none' ? labelsOf(cloud, box.width, CHARACTER[scale]) : []),
    [box, cloud, labelsOf, scale],
  )

  return (
    <>
      <span ref={plotRef} className={cn(styles.plot, className)} data-cloud={figure} aria-hidden="true">
        <canvas ref={canvasRef} className={styles.canvas} />
        <i className={styles.mark} data-on={seat ? '' : undefined} style={seat ? { left: seat[0], top: seat[1] } : undefined} />
        {children}
      </span>
      {scale === 'none' ? null : (
        <span className={styles.axis} aria-hidden="true" data-axis="">
          {labels.map(({ left, mark: at, text, middle }) => (
            <i key={middle ? 'middle' : text} data-middle={middle && ''} style={{ left, '--mark': `${at.toFixed(1)}px` } as React.CSSProperties}>{text}</i>
          ))}
        </span>
      )}
    </>
  )
}
