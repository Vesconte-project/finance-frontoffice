import { useLayoutEffect, useMemo, useState, type RefObject } from 'react'
import type { Catalogue } from '@/lib/companies/catalogue'
import type { Cloud } from '@/lib/companies/cloud'
import type { Slot } from '@/lib/companies/choice'
import type { FigureKey } from '@/lib/companies/contract'
import { LONE_ROOM, ownRadius, ringRadius } from '@/lib/watched/columns'
import type { WatchedFigure } from '@/lib/watched/figures'

/** One figure's column, as its crowd and every row under it draw it. */
export type Column = {
  key: FigureKey
  slot: Slot
  cloud: Cloud
  width: number
  /** The value in the middle of every company with the figure. */
  middle: number | null
  /** Where the line falls, on half a pixel so it is sharp. */
  stem: number
  /** Columns begin between pixels: the crowd's ring, the line and every branch move to the same whole one. */
  nudge: number
}

type Measured = { width: number; nudges: readonly number[] }

function measure(parts: HTMLElement): Measured {
  const boxes = [...parts.children].map((column) => column.getBoundingClientRect())
  return { width: Math.floor(boxes[0]?.width ?? 0), nudges: boxes.map(({ left }) => Number((Math.round(left) - left).toFixed(2))) }
}

const isSame = (one: Measured | null, other: Measured) => one?.width === other.width && one.nudges.join() === other.nudges.join()

function useMeasured(partsRef: RefObject<HTMLElement | null>, figures: number, isHere: boolean): Measured | null {
  const [measured, setMeasured] = useState<Measured | null>(null)
  useLayoutEffect(() => {
    const parts = partsRef.current
    if (!parts || figures === 0 || !isHere) return
    const look = () => {
      const next = measure(parts)
      setMeasured((known) => (isSame(known, next) ? known : next))
    }
    look()
    const observer = new ResizeObserver(look)
    observer.observe(parts)
    // The columns can move without a new width: the page stays in the middle of a wider window.
    observer.observe(document.documentElement)
    return () => observer.disconnect()
  }, [figures, isHere, partsRef])
  return measured?.nudges.length === figures && measured.width > 0 ? measured : null
}

/** What the reader's own companies need in a crowd this wide. Alone on the list, the company has a ring instead of a dot. */
export const ownDots = (places: readonly number[], width: number, middle: boolean) => ({
  places,
  room: places.length === 1 ? LONE_ROOM : ownRadius(width),
  middle: middle ? ringRadius(width) + 1 : null,
})

/** Null until the crowds have their place on the page. */
export function useColumns({ catalogue, partsRef, figures, places, height }: {
  catalogue: Catalogue | null
  partsRef: RefObject<HTMLElement | null>
  figures: readonly WatchedFigure[]
  places: readonly number[]
  height: number
}): readonly Column[] | null {
  const measured = useMeasured(partsRef, figures.length, catalogue !== null)
  return useMemo(() => {
    if (!catalogue || !measured) return null
    const { width, nudges } = measured
    return figures.map(({ key, slot }, index) => {
      const cloud = catalogue.clouds.cloud(key, width, height, [key], ownDots(places, width, true))
      const middle = catalogue.middle(key)
      return { key, slot, cloud, width, middle, nudge: nudges[index]!, stem: middle === null ? 0.5 : Math.round(cloud.xOf(middle)) + 0.5 }
    })
  }, [catalogue, figures, height, measured, places])
}
