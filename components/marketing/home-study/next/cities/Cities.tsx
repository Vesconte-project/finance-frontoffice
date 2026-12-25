'use client'

import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useScrollRuntime } from '@/components/motion/ScrollRuntime'
import Play from '../../one/manhattan/Play'
import type { City, CityId } from './city'
import styles from './City.module.css'
import { namesOf } from './fetch'
import Line, { LASTS } from './Line'
import Names from './Names'
import Plate from './Plate'
import type { Sky } from './sky'
import Words from './Words'

/**
 * The motion of a new city, in milliseconds; how long the old one waits, whole, for pictures that do not come; and then how
 * long it stands without its words while those that came are made ready to show.
 */
const TURNS = 1300
const PATIENCE = 5000
const READY = 200

/** The pictures of a city that this theme and this width use. */
const seen = (sea: Element, city: CityId) => [...sea.querySelectorAll<HTMLImageElement>(`[data-city="${city}"] img`)].filter((img) => img.getClientRects().length > 0)

/** Resolves when they are there, have failed, or are late: the names can stand without them. */
const decoded = (images: HTMLImageElement[], wait: number) => Promise.race([
  Promise.all(images.map((img) => img.decode().catch(() => undefined))),
  new Promise((done) => window.setTimeout(done, wait)),
])

/** A city the section can show: all of them, or the one it is about. */
type Stop = { id: CityId; name: string; sky?: Sky; source: ReactNode }

/**
 * One city, and the way to the others. Only the first comes with the page: the names of another and its pictures are
 * fetched when the reader reaches for it, and it comes over the last when they are there.
 */
export default function Cities({ first, stops, at, hour, walks }: { first: City; stops: readonly Stop[]; at: number; hour?: boolean; walks?: boolean }) {
  const { reducedMotion } = useScrollRuntime()
  const sea = useRef<HTMLDivElement>(null)
  const asked = useRef(first.id)
  const [chosen, setChosen] = useState(first.id)
  const [{ city, before }, show] = useState<{ city: City; before?: City }>({ city: first })
  const id = `next-city-${first.id}`
  const row = stops.length > 1
  const skyOf = (each: CityId) => stops.find((stop) => stop.id === each)?.sky

  const fetched = async (next: CityId) => {
    const files = seen(sea.current!, city.id).map((img) => {
      const file = new Image()
      if (img.currentSrc) file.src = img.currentSrc.replace(`next-city-${city.id}-`, `next-city-${next}-`).replace(/(light|dark)(?=\.\w+$)/, (theme) => skyOf(next) ?? theme)
      return file
    })
    const [names] = await Promise.all([namesOf(next), decoded(files, PATIENCE)])
    return names
  }
  const reach = (next: CityId) => { if (next !== city.id) fetched(next).catch(() => undefined) }

  const go = async (next: CityId) => {
    if (next === asked.current) return
    asked.current = next
    setChosen(next)
    try {
      const names = await fetched(next)
      if (asked.current === next) show((last) => (last.city.id === next ? last : { city: names, before: last.city }))
    } catch {
      // Its names did not come: the reader stays where the picture is, and can ask again.
      if (asked.current !== next) return
      asked.current = city.id
      setChosen(city.id)
    }
  }

  // The finished picture is what React renders; `data-turn` holds the motion at its beginning, then lets it go.
  useLayoutEffect(() => {
    const root = sea.current
    if (!root || !before) return
    let timer = 0
    const finish = () => {
      window.clearTimeout(timer)
      window.removeEventListener('beforeprint', finish)
      delete root.dataset.turn
      show((last) => (last.before ? { city: last.city } : last))
    }
    // Before anything is measured: what stays in place then goes over to the new light.
    root.dataset.turn = 'wait'
    const images = seen(root, city.id)
    images.forEach((img) => { img.loading = 'eager' })
    window.addEventListener('beforeprint', finish)
    let left = false
    void decoded(images, READY).then(() => {
      if (left) return
      if (reducedMotion || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return finish()
      root.dataset.turn = 'run'
      timer = window.setTimeout(finish, TURNS + 100)
    })
    return () => {
      left = true
      window.clearTimeout(timer)
      window.removeEventListener('beforeprint', finish)
    }
  }, [city, before, reducedMotion])

  return (
    // The names that run along a picture all stand in its lower half: they wait until that is in view.
    <Play className={styles.section} aria-labelledby={id} data-theme-preview={skyOf(city.id)} start={first.along === 'x' ? 0.4 : 0.8} lasts={LASTS}>
      <div ref={sea} className={styles.sea} data-row={row ? '' : undefined} data-plain={city.plain ? '' : undefined}>
        {before ? <Plate key={before.id} city={before.id} sky={skyOf(before.id)} /> : null}
        <Plate key={city.id} city={city.id} sky={skyOf(city.id)} className={styles.over} />
        <Words key={`words-${city.id}`} city={city} at={at} id={id} hour={hour} />
        {row ? (
          <div className={styles.others} role="group" aria-label="City">
            {stops.map(({ id: next, name }) => (
              <button key={next} type="button" aria-pressed={next === chosen} onClick={() => void go(next)} onPointerEnter={() => reach(next)} onFocus={() => reach(next)}>{name}</button>
            ))}
          </div>
        ) : null}
        <Names key={`desk-${city.id}`} city={city} cut="desk" walks={walks} />
        <Names key={`phone-${city.id}`} city={city} cut="phone" walks={walks} />
        <Line key={`line-${city.id}`} city={city} />
      </div>
      {/* The captions share one place, as high as the longest of them, so the page keeps its height. */}
      <div className={styles.sources}>
        {stops.map(({ id: each, source }) => <div key={each} data-shown={each === city.id ? '' : undefined}>{source}</div>)}
      </div>
    </Play>
  )
}
