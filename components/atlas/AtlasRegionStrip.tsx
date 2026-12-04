'use client'

import { useCallback, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import type { AtlasZone } from '@/lib/atlas-model'
import { regionReading, stripLabelLimit, type RegionStrip } from '@/lib/atlas-panels'
import { zoneColor } from './atlas-canvas'
import { formatCap } from './atlas-format'
import styles from './AtlasRegionStrip.module.css'

type Props = {
  strip: RegionStrip
  hues: ReadonlyMap<string, number>
  dark: boolean
  selectedZone: string | null
  /** The region under the pointer on the map: its segment lights up too. */
  mapZone: string | null
  onHover: (zoneId: string | null) => void
  onSelect: (zone: AtlasZone) => void
  /** The key of the layers drawn over the map, when any is on. */
  legend?: ReactNode
  /** Where the strip sits: along the map's foot, or in the details panel at rest. */
  place?: 'band' | 'panel'
}

/** How a segment names itself inside: name and count, the name alone, or nothing when neither fits. */
type Fit = 'full' | 'name' | 'none'

const DRAG = 4

/**
 * The region strip: the week's regions as one bar, each segment as wide as its share of the
 * companies (or of market value when the map is sized by value), in the colour the map draws it.
 * Pointing at, focusing or scrubbing across a segment lights its region on the map and names it
 * above the strip; releasing, a click or Enter selects it, and the details panel opens on it.
 * It is the list path to every region: one tab stop, the arrow keys move between regions.
 */
export default function AtlasRegionStrip({ strip, hues, dark, selectedZone, mapZone, onHover, onSelect, legend, place = 'band' }: Props) {
  const barRef = useRef<HTMLDivElement>(null)
  const buttons = useRef<Array<HTMLButtonElement | null>>([])
  const readingRef = useRef<HTMLSpanElement>(null)
  const scrub = useRef<{ id: number; startX: number; moved: boolean } | null>(null)
  const [active, setActive] = useState<number | null>(null)
  const [fits, setFits] = useState<Fit[]>([])
  const { segments } = strip
  const selectedIndex = segments.findIndex((segment) => segment.zone.zoneId === selectedZone)
  const [focusIndex, setFocusIndex] = useState(0)
  const tabIndex = selectedIndex >= 0 ? selectedIndex : Math.min(focusIndex, Math.max(0, segments.length - 1))
  const mapIndex = segments.findIndex((segment) => segment.zone.zoneId === mapZone)
  const shown = active ?? (mapIndex >= 0 ? mapIndex : selectedIndex >= 0 ? selectedIndex : null)

  const nameOf = (zone: AtlasZone) => zone.label.replace(/_/g, ' ')
  const capOf = (zone: AtlasZone) => formatCap(zone.totalMarketCap)
  const spoken = (zone: AtlasZone) => {
    const cap = capOf(zone)
    const count = `${zone.memberCount} ${zone.memberCount === 1 ? 'company' : 'companies'}`
    return strip.by === 'value' && cap ? `${nameOf(zone)}, ${cap} market value, ${count}` : `${nameOf(zone)}, ${count}`
  }

  // Names go inside the largest segments that hold them; the rest are named above when pointed at.
  useLayoutEffect(() => {
    const bar = barRef.current
    if (!bar) return
    const measure = () => {
      const limit = place === 'panel' ? 0 : stripLabelLimit(bar.clientWidth)
      setFits(buttons.current.slice(0, segments.length).map((button, index): Fit => {
        if (!button || index >= limit) return 'none'
        const room = button.clientWidth - 12
        const [name, count] = [...button.querySelectorAll<HTMLElement>('[data-part]')].map((part) => part.scrollWidth)
        if ((name ?? 0) + 6 + (count ?? 0) <= room) return 'full'
        return (name ?? 0) <= room ? 'name' : 'none'
      }))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(bar)
    return () => observer.disconnect()
  }, [place, segments])

  // The reading above the strip stands over the segment it names, kept inside the strip's width.
  useLayoutEffect(() => {
    const reading = readingRef.current
    const bar = barRef.current
    if (!reading || !bar) return
    const button = shown === null ? null : buttons.current[shown]
    if (!button) {
      reading.style.left = '0px'
      return
    }
    const centre = button.offsetLeft + button.offsetWidth / 2
    const half = reading.offsetWidth / 2
    reading.style.left = `${Math.max(0, Math.min(bar.clientWidth - reading.offsetWidth, centre - half))}px`
  }, [shown, segments])

  const light = useCallback((index: number | null) => {
    setActive(index)
    onHover(index === null ? null : segments[index]?.zone.zoneId ?? null)
  }, [onHover, segments])

  const indexAt = (clientX: number) => {
    let nearest = 0
    let distance = Number.POSITIVE_INFINITY
    buttons.current.slice(0, segments.length).forEach((button, index) => {
      if (!button) return
      const rect = button.getBoundingClientRect()
      const gap = clientX < rect.left ? rect.left - clientX : clientX > rect.right ? clientX - rect.right : 0
      if (gap < distance) {
        distance = gap
        nearest = index
      }
    })
    return nearest
  }

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    scrub.current = { id: event.pointerId, startX: event.clientX, moved: false }
    light(indexAt(event.clientX))
  }
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const drag = scrub.current
    if (drag && drag.id === event.pointerId && Math.abs(event.clientX - drag.startX) > DRAG) drag.moved = true
    // a mouse names what it points at; a finger only while it scrubs
    if (drag || event.pointerType === 'mouse') {
      const index = indexAt(event.clientX)
      if (index !== active) light(index)
    }
  }
  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const drag = scrub.current
    if (!drag || drag.id !== event.pointerId) return
    scrub.current = null
    const index = indexAt(event.clientX)
    const segment = segments[index]
    if (segment) {
      setFocusIndex(index)
      onSelect(segment.zone)
    }
    if (event.pointerType !== 'mouse') light(null)
  }
  const onPointerCancel = () => {
    scrub.current = null
    light(null)
  }

  const move = (index: number) => {
    const next = Math.max(0, Math.min(segments.length - 1, index))
    setFocusIndex(next)
    buttons.current[next]?.focus()
  }
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const keys: Record<string, number> = { ArrowRight: index + 1, ArrowDown: index + 1, ArrowLeft: index - 1, ArrowUp: index - 1, Home: 0, End: segments.length - 1 }
    if (!(event.key in keys)) return
    event.preventDefault()
    move(keys[event.key])
  }

  if (!segments.length) return null
  const rest = `${segments.length} regions · by ${strip.by === 'value' ? 'market value' : 'companies'}`
  const reading = shown !== null && segments[shown] ? regionReading(segments[shown].zone, strip.by, capOf(segments[shown].zone)) : null

  return (
    <div className={styles.strip} data-place={place} data-dark={dark ? '' : undefined} data-atlas-strip="">
      {legend}
      <p className={styles.readingLine} aria-hidden="true">
        <span ref={readingRef} className={styles.reading} data-resting={reading ? undefined : ''}>{reading ?? rest}</span>
      </p>
      <div
        ref={barRef}
        className={styles.bar}
        role="toolbar"
        aria-label={`Regions, sized by ${strip.by === 'value' ? 'market value' : 'companies'}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onPointerLeave={(event) => {
          if (!scrub.current && event.pointerType === 'mouse') light(null)
        }}
      >
        {segments.map((segment, index) => {
          const zone = segment.zone
          const fit = fits[index] ?? 'none'
          return (
            <button
              key={zone.zoneId}
              ref={(element) => { buttons.current[index] = element }}
              type="button"
              className={styles.segment}
              style={{ '--zone': zoneColor(hues.get(zone.zoneId) ?? 200, dark), flexGrow: segment.share } as CSSProperties}
              tabIndex={index === tabIndex ? 0 : -1}
              aria-label={spoken(zone)}
              aria-pressed={zone.zoneId === selectedZone}
              data-lit={index === shown ? '' : undefined}
              data-fit={fit}
              onKeyDown={(event) => onKeyDown(event, index)}
              onFocus={() => {
                setFocusIndex(index)
                light(index)
              }}
              onBlur={(event) => {
                if (!barRef.current?.contains(event.relatedTarget as Node | null)) light(null)
              }}
              // A pointer selects on release (above); a click with no pointer is the keyboard's Enter or Space.
              onClick={(event) => {
                if (event.detail === 0) onSelect(zone)
              }}
            >
              <span className={styles.name} data-part="">{nameOf(zone)}</span>
              <span className={styles.count} data-part="">{strip.by === 'value' ? capOf(zone) ?? zone.memberCount : zone.memberCount}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
