import { useCallback, useLayoutEffect, useMemo, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import CloudPlot from '@/components/companies/CloudPlot'
import type { DrawnCloud } from '@/components/companies/fly-clouds'
import type { Tone } from '@/components/companies/draw-cloud'
import { useDrawing } from '@/components/companies/shared'
import { useSignal } from '@/components/companies/signal'
import type { Cloud, OwnDots } from '@/lib/companies/cloud'
import { valueOf, type FigureKey } from '@/lib/companies/contract'
import { writeFigure } from '@/lib/companies/format'
import type { StemLabel } from '@/lib/watched/scale'
import { useWatch } from './shared'
import styles from './OwnCloud.module.css'

/** How near the pointer has to come to one of the reader's dots. */
const NEAR_PX = 14

/** The reader's company nearest the pointer in a cloud, by its place. */
function dotAt({ plot, cloud, own }: DrawnCloud, { clientX, clientY }: PointerEvent): number | null {
  const { left, top } = plot.getBoundingClientRect()
  const away = (own?.places ?? []).flatMap((place) => {
    const seat = cloud.seats.get(place)
    return seat ? [{ place, by: Math.hypot(left + seat[0] - clientX, top + seat[1] - clientY) }] : []
  })
  const nearest = away.sort((a, b) => a.by - b.by)[0]
  return nearest && nearest.by < NEAR_PX ? nearest.place : null
}

type Over = { place: number; seat: readonly [number, number]; width: number }

/** The dot under the pointer, for the part of the page a cloud stands in: it says its name and value, and lights its row. */
export function usePointing(figure: FigureKey, { registers }: { /** This cloud is the one that travels when the figure changes place. */ registers: boolean }) {
  const { pointed, drawn, isHeld } = useWatch()
  const here = useRef<DrawnCloud | null>(null)
  const [over, setOver] = useState<Over | null>(null)
  const onDrawn = useCallback((cloud: DrawnCloud | null) => {
    here.current = cloud
    if (!registers) return
    if (cloud) drawn.set(figure, cloud)
    else drawn.delete(figure)
  }, [drawn, figure, registers])
  return {
    over,
    onDrawn,
    handlers: {
      onPointerMove(event: PointerEvent) {
        const cloud = here.current
        if (event.pointerType === 'touch' || isHeld() || !cloud) return
        const place = dotAt(cloud, event)
        if (place === (over?.place ?? null)) return
        pointed.set(place)
        setOver(place === null ? null : { place, seat: cloud.cloud.seats.get(place)!, width: cloud.plot.clientWidth })
      },
      onPointerLeave() {
        if (over) pointed.set(null)
        setOver(null)
      },
    },
  }
}

/** Every company with a figure as dots, and the reader's own on top. */
export default function OwnCloud({ figure, pointing: { over, onDrawn }, dots, radius, colour, tone, together, rises, scale, labelsOf, children }: {
  figure: FigureKey
  pointing: Pick<ReturnType<typeof usePointing>, 'over' | 'onDrawn'>
  dots: OwnDots
  radius: number
  colour: string
  tone: Tone
  together?: readonly FigureKey[]
  rises: boolean
  scale: 'small' | 'large'
  labelsOf?: (cloud: Cloud, width: number, character: number) => readonly StemLabel[]
  /** What stands over the dots: the ring of the middle value and its line. */
  children?: ReactNode
}) {
  const { pointed } = useWatch()
  const marked = useSignal(pointed)
  const own = useMemo(() => ({ dots, paint: { places: dots.places, radius, colour } }), [colour, dots, radius])
  return (
    <CloudPlot
      figure={figure}
      together={together}
      tone={tone}
      mark={dots.places.length === 1 ? dots.places[0] : marked}
      rises={rises}
      scale={scale}
      own={own}
      labelsOf={labelsOf}
      onDrawn={onDrawn}
    >
      {children}
      {over ? <Tip figure={figure} {...over} /> : null}
    </CloudPlot>
  )
}

function Tip({ figure, place, seat: [x, y], width }: { figure: FigureKey } & Over) {
  const { catalogue } = useDrawing()
  const ref = useRef<HTMLSpanElement>(null)
  const company = catalogue.companies[place]!
  useLayoutEffect(() => {
    const tip = ref.current
    if (tip) tip.style.left = `${Math.max(0, Math.min(width - tip.offsetWidth, x - tip.offsetWidth / 2))}px`
  }, [width, x])
  return (
    <span ref={ref} className={styles.tip} style={{ top: y }}>
      {company.name}<b>{writeFigure(figure, valueOf(company, figure)!)}</b>
    </span>
  )
}
