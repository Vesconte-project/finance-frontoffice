'use client'

import { useLayoutEffect, useRef, useState } from 'react'
import { useScrollRuntime } from '@/components/motion/ScrollRuntime'
import { CITIES } from './all'
import type { CityId } from './city'
import styles from './City.module.css'
import { DAY } from './hour'
import Names from './Names'
import Plate from './Plate'
import Sources from './Sources'
import Words from './Words'

/** The motion of a new city, in milliseconds; and how long the old one waits for a file that does not come. */
const LASTS = 1300
const PATIENCE = 5000

/** The pictures of a city that this theme and this width use. */
const seen = (sea: Element, city: CityId) => [...sea.querySelectorAll<HTMLImageElement>(`[data-city="${city}"] img`)].filter((img) => img.getClientRects().length > 0)

/** Resolves when they are there, or have failed: the names can stand without them. */
const decoded = (images: HTMLImageElement[]) => Promise.race([
  Promise.all(images.map((img) => img.decode().catch(() => undefined))),
  new Promise((done) => window.setTimeout(done, PATIENCE)),
])

/** One city, and the way to the other three. The next one's files are fetched when the reader reaches for its name; it comes over the last when they are there. */
export default function Cities({ first, at, id }: { first: CityId; at: number; id: string }) {
  const { reducedMotion } = useScrollRuntime()
  const sea = useRef<HTMLDivElement>(null)
  const asked = useRef(first)
  const [chosen, setChosen] = useState(first)
  const [{ city, before }, show] = useState<{ city: CityId; before?: CityId }>({ city: first })
  const shown = CITIES[city]

  const fetched = (next: CityId) => decoded(seen(sea.current!, city).map((img) => {
    const file = new Image()
    if (img.currentSrc) file.src = img.currentSrc.replace(`next-city-${city}-`, `next-city-${next}-`)
    return file
  }))

  const go = async (next: CityId) => {
    if (next === asked.current) return
    asked.current = next
    setChosen(next)
    await fetched(next)
    if (asked.current === next) show((last) => (last.city === next ? last : { city: next, before: last.city }))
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
    const images = seen(root, city)
    images.forEach((img) => { img.loading = 'eager' })
    root.dataset.turn = 'wait'
    window.addEventListener('beforeprint', finish)
    let left = false
    void decoded(images).then(() => {
      if (left) return
      if (reducedMotion || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return finish()
      root.dataset.turn = 'run'
      timer = window.setTimeout(finish, LASTS + 100)
    })
    return () => {
      left = true
      window.clearTimeout(timer)
      window.removeEventListener('beforeprint', finish)
    }
  }, [city, before, reducedMotion])

  return (
    <>
      <div ref={sea} className={styles.sea}>
        {before ? <Plate key={before} city={before} /> : null}
        <Plate key={city} city={city} className={styles.over} />
        <Words key={`words-${city}`} city={shown} at={at} id={id} />
        <div className={styles.others} role="group" aria-label="City">
          {DAY.map((next) => (
            <button key={next} type="button" aria-pressed={next === chosen} onClick={() => void go(next)} onPointerEnter={() => void fetched(next)} onFocus={() => void fetched(next)}>{CITIES[next].name}</button>
          ))}
        </div>
        <Names key={`desk-${city}`} city={shown} cut="desk" />
        <Names key={`phone-${city}`} city={shown} cut="phone" />
      </div>
      {/* The four captions share one place, as high as the longest of them, so the page keeps its height. */}
      <div className={styles.sources}>
        {DAY.map((each) => <div key={each} data-shown={each === city ? '' : undefined}><Sources city={each} /></div>)}
      </div>
    </>
  )
}
