'use client'

import { useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import type { AtlasZone } from '@/lib/atlas-model'
import { STRIP_MEASURE_NAME, mergedReading, regionReading, stripLabelLimit, stripWindow, type RegionChange, type RegionSegment, type RegionStrip } from '@/lib/atlas-panels'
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
  /** The Size by control, on the line that names the strip at rest. */
  control?: ReactNode
  /** Pro, sized by changes: each region's six-month moves, for its line. */
  changes?: ReadonlyMap<string, RegionChange> | null
}

/** How a segment names itself inside: name and count, the name alone, or nothing when neither fits. */
type Fit = 'full' | 'name' | 'none'

/** One press target in the bar: a region, the "+N" that opens the smaller regions, or the way back from them. */
type Item = { kind: 'zone'; segment: RegionSegment } | { kind: 'more'; rest: RegionSegment[] } | { kind: 'back' }

const DRAG = 4

/**
 * The region strip: the week's regions as one bar, each segment as wide as its share of the measure
 * chosen with Size by (companies, market value, moves together, or Pro's changes), in the colour the map
 * draws it. No segment is narrower than 24 px: the smallest regions merge into one "+N" that opens into
 * them. Pointing at, focusing or scrubbing across a segment lights its region on the map and names it
 * above the strip with its value; releasing, a click or Enter selects it, and the details panel opens on
 * it. It is the list path to every region: one tab stop, the arrow keys move between regions.
 */
export default function AtlasRegionStrip({ strip, hues, dark, selectedZone, mapZone, onHover, onSelect, legend, control, changes = null }: Props) {
  const barRef = useRef<HTMLDivElement>(null)
  const buttons = useRef<Array<HTMLButtonElement | null>>([])
  const readingRef = useRef<HTMLSpanElement>(null)
  const scrub = useRef<{ id: number; startX: number; moved: boolean } | null>(null)
  const [active, setActive] = useState<number | null>(null)
  const [fits, setFits] = useState<Fit[]>([])
  const [width, setWidth] = useState(0)
  // the first region shown once the "+N" is opened; a new measure or a new week shows every region again
  const stripKey = `${strip.by}|${strip.segments.map((segment) => segment.zone.zoneId).join(',')}`
  const [opened, setOpened] = useState<{ key: string; offset: number }>({ key: stripKey, offset: 0 })
  const offset = opened.key === stripKey ? opened.offset : 0
  const pendingFocus = useRef<'first' | 'more' | null>(null)

  const { segments } = strip
  const view = stripWindow(segments, width, offset)
  const items: Item[] = [
    ...(view.back ? [{ kind: 'back' } as const] : []),
    ...view.shown.map((segment) => ({ kind: 'zone', segment }) as const),
    ...(view.rest.length ? [{ kind: 'more', rest: view.rest } as const] : []),
  ]
  const holds = (item: Item, zoneId: string | null) => zoneId !== null && (
    item.kind === 'zone' ? item.segment.zone.zoneId === zoneId
      : item.kind === 'more' ? item.rest.some((segment) => segment.zone.zoneId === zoneId) : false)
  const selectedIndex = items.findIndex((item) => holds(item, selectedZone))
  const [focusIndex, setFocusIndex] = useState(0)
  const tabIndex = selectedIndex >= 0 ? selectedIndex : Math.min(focusIndex, Math.max(0, items.length - 1))
  const mapIndex = items.findIndex((item) => holds(item, mapZone))
  const shown = active ?? (mapIndex >= 0 ? mapIndex : selectedIndex >= 0 ? selectedIndex : null)

  const nameOf = (zone: AtlasZone) => zone.label.replace(/_/g, ' ')
  const capOf = (zone: AtlasZone) => formatCap(zone.totalMarketCap)
  const readingOf = (item: Item) => item.kind === 'zone'
    ? regionReading(item.segment.zone, strip.by, capOf(item.segment.zone), changes?.get(item.segment.zone.zoneId) ?? null)
    : item.kind === 'more' ? mergedReading(item.rest) : 'Every region'
  const countOf = (zone: AtlasZone): string | number => {
    if (strip.by === 'value') return capOf(zone) ?? zone.memberCount
    if (strip.by === 'cohesion') return zone.cohesion !== null ? zone.cohesion.toFixed(2) : ''
    if (strip.by === 'changed') return changeCount(changes?.get(zone.zoneId))
    return zone.memberCount
  }
  const spoken = (item: Item) => {
    if (item.kind === 'back') return 'Back to every region'
    if (item.kind === 'more') return `${mergedReading(item.rest)}: show them`
    const zone = item.segment.zone
    const count = `${zone.memberCount} ${zone.memberCount === 1 ? 'company' : 'companies'}`
    if (strip.by === 'value') return `${nameOf(zone)}, ${capOf(zone)} market value, ${count}`
    if (strip.by === 'cohesion') return `${nameOf(zone)}, moves together ${zone.cohesion !== null ? zone.cohesion.toFixed(2) : 'not measured'}, ${count}`
    if (strip.by === 'changed') return `${nameOf(zone)}, ${changes?.get(zone.zoneId)?.joined ?? 0} joined and ${changes?.get(zone.zoneId)?.left ?? 0} left in six months, ${count}`
    return `${nameOf(zone)}, ${count}`
  }

  // The bar's width decides what fits; names go inside the segments that hold them.
  useLayoutEffect(() => {
    const bar = barRef.current
    if (!bar) return
    const measure = () => {
      setWidth((current) => (current === bar.clientWidth ? current : bar.clientWidth))
      const limit = stripLabelLimit(bar.clientWidth)
      setFits(buttons.current.slice(0, items.length).map((button, index): Fit => {
        if (!button) return 'none'
        const room = button.clientWidth - 12
        const [name, count] = [...button.querySelectorAll<HTMLElement>('[data-part]')].map((part) => part.scrollWidth)
        // the "+N" and the way back always say what they are when they have room; a region only past the phone width
        if (button.dataset.kind !== 'zone') return (name ?? 0) <= room + 8 ? 'name' : 'none'
        if (index >= limit) return 'none'
        if ((name ?? 0) + 6 + (count ?? 0) <= room) return 'full'
        return (name ?? 0) <= room ? 'name' : 'none'
      }))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(bar)
    return () => observer.disconnect()
  }, [stripKey, offset, width, items.length])

  // Opening or closing the "+N" moves focus to what the reader asked for.
  useLayoutEffect(() => {
    const wanted = pendingFocus.current
    if (!wanted) return
    pendingFocus.current = null
    const index = wanted === 'first' ? items.findIndex((item) => item.kind === 'zone') : items.findIndex((item) => item.kind === 'more')
    if (index >= 0) {
      setFocusIndex(index)
      buttons.current[index]?.focus()
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- runs when the window opens or closes; items follow offset
  }, [offset, stripKey])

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
  })

  const light = (index: number | null) => {
    setActive(index)
    const item = index === null ? null : items[index]
    onHover(item?.kind === 'zone' ? item.segment.zone.zoneId : null)
  }

  const choose = (index: number, fromKeyboard: boolean) => {
    const item = items[index]
    if (!item) return
    if (item.kind === 'zone') {
      setFocusIndex(index)
      onSelect(item.segment.zone)
      return
    }
    const next = item.kind === 'more' ? segments.indexOf(item.rest[0]) : 0
    if (fromKeyboard) pendingFocus.current = item.kind === 'more' ? 'first' : 'more'
    setOpened({ key: stripKey, offset: next })
    setActive(null)
  }

  const indexAt = (clientX: number) => {
    let nearest = 0
    let distance = Number.POSITIVE_INFINITY
    buttons.current.slice(0, items.length).forEach((button, index) => {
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
    choose(indexAt(event.clientX), false)
    if (event.pointerType !== 'mouse') light(null)
  }
  const onPointerCancel = () => {
    scrub.current = null
    light(null)
  }

  const move = (index: number) => {
    const next = Math.max(0, Math.min(items.length - 1, index))
    setFocusIndex(next)
    buttons.current[next]?.focus()
  }
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const keys: Record<string, number> = { ArrowRight: index + 1, ArrowDown: index + 1, ArrowLeft: index - 1, ArrowUp: index - 1, Home: 0, End: items.length - 1 }
    if (!(event.key in keys)) return
    event.preventDefault()
    move(keys[event.key])
  }

  if (!segments.length) return null
  const rest = `${segments.length} regions · by ${STRIP_MEASURE_NAME[strip.by]}`
  const reading = shown !== null && items[shown] ? readingOf(items[shown]) : null
  const color = (zone: AtlasZone) => zoneColor(hues.get(zone.zoneId) ?? 200, dark)

  return (
    <div className={styles.strip} data-dark={dark ? '' : undefined} data-atlas-strip="" data-measure={strip.by}>
      {legend}
      <div className={styles.head}>
        <p className={styles.readingLine} aria-hidden="true">
          <span ref={readingRef} className={styles.reading} data-resting={reading ? undefined : ''}>{reading ?? rest}</span>
        </p>
        {control ? <div className={styles.measure}>{control}</div> : null}
      </div>
      <div
        ref={barRef}
        className={styles.bar}
        data-atlas-strip-bar=""
        role="toolbar"
        aria-label={`Regions, sized by ${STRIP_MEASURE_NAME[strip.by]}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onPointerLeave={(event) => {
          if (!scrub.current && event.pointerType === 'mouse') light(null)
        }}
      >
        {items.map((item, index) => {
          const fit = fits[index] ?? 'none'
          const zone = item.kind === 'zone' ? item.segment.zone : null
          const grow = item.kind === 'zone' ? item.segment.share : item.kind === 'more' ? item.rest.reduce((sum, segment) => sum + segment.share, 0) : 0
          const style = {
            ...(zone ? { '--zone': color(zone) } : {}),
            ...(item.kind === 'more' ? { '--zones': item.rest.slice(0, 6).map((segment) => color(segment.zone)).join(', ') } : {}),
            flexGrow: grow,
          } as CSSProperties
          return (
            <button
              key={zone ? zone.zoneId : item.kind}
              ref={(element) => { buttons.current[index] = element }}
              type="button"
              className={styles.segment}
              style={style}
              tabIndex={index === tabIndex ? 0 : -1}
              aria-label={spoken(item)}
              aria-pressed={zone ? zone.zoneId === selectedZone : undefined}
              data-kind={item.kind}
              data-holds-selected={item.kind === 'more' && holds(item, selectedZone) ? '' : undefined}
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
                if (event.detail === 0) choose(index, true)
              }}
            >
              {zone ? (
                <>
                  <span className={styles.name} data-part="">{nameOf(zone)}</span>
                  <span className={styles.count} data-part="">{countOf(zone)}</span>
                </>
              ) : (
                <span className={styles.name} data-part="">{item.kind === 'more' ? `+${item.rest.length}` : '‹'}</span>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}

function changeCount(change: RegionChange | undefined): string {
  return `+${change?.joined ?? 0} −${change?.left ?? 0}`
}
