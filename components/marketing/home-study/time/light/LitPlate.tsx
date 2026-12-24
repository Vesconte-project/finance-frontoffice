'use client'

import { useEffect, useRef, useSyncExternalStore } from 'react'
import { lightAt, openRelief, type Cut, type Light, type Relief, type Theme } from './relief'
import { clock, hourAt, sunrise, type Hour, type Place } from './sky'
import styles from './LitPlate.module.css'

const APPLE_PARK: Place = { lat: 37.3349, lon: -122.009, zone: 'America/Los_Angeles', city: 'Cupertino' }
const FILES = '/home-study/time-light-'

/** The ring's outer eave is 235 m from its centre, the inner one 0.739 of that. */
const cut = (name: string, left: number, width: number, north: number, reach: number, radius: number): Cut => ({ name, left, width, north, reach, metres: 235.05 / radius, radius, inner: radius * 0.7391 })
const CUTS: Record<string, Cut> = {
  desk: cut('desk', -960, 1920, 372, 704, 330),
  tablet: cut('tablet', -320, 640, 188, 340, 150),
  phone: cut('phone', -210, 420, 188, 340, 150),
}

/** From sunrise to now. */
const TRAVEL = 1100
/** The level line has crossed, and the place below it is going: now the sun comes up over what stays. */
const AFTER = 560

/** What the caption says; before the light is on, the server's words stand for the plate it sent. */
let said: string | null = null
const readers = new Set<() => void>()
const say = (words: string | null) => { said = words; readers.forEach((read) => read()) }
const subscribe = (read: () => void) => { readers.add(read); return () => { readers.delete(read) } }

export function LightWords({ children }: { children: string }) {
  return useSyncExternalStore(subscribe, () => said ?? children, () => children)
}

/** The clock's own full stop ends the sentence. */
const words = ({ by, time }: Hour, place: Place) => `Light: the ${by === 'held' ? 'last sun' : by} in ${place.city}, ${clock(time, place)}`

/** Stands exactly on the plate and shows the same place under the light of now. Without it the plate is complete. */
export default function LitPlate({ at }: { at?: number }) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    const plan = canvas?.closest<HTMLElement>('[data-plan]')
    const section = canvas?.closest('section')
    if (!canvas || !plan || !section) return
    let relief: Relief | null = null
    let open: string | null = null
    let gone = false
    let frame = 0
    let timer = 0
    let arriving = false
    let toned: Theme | null = null
    let box: readonly [number, number, number, number] = [0, 0, 1, 1]
    const began = Date.now()
    const now = () => (at === undefined ? Date.now() : at + (Date.now() - began))

    /** The plate the page has chosen by width and theme says which files are wanted. */
    const wanted = () => {
      const plate = Array.from(plan.querySelectorAll('img')).find((image) => image.getClientRects().length > 0)
      const [, name, theme] = plate?.currentSrc.match(/time-light-(\w+)-plate-(light|dark)/) ?? []
      return name ? { plate: plate!, cut: CUTS[name], theme: theme as Theme } : null
    }
    /** Only what the screen shows of the plate is drawn, two pixels for one: a plain screen makes them one again, and the edges of the shadows are soft. */
    const fit = ({ plate, cut: { left, width, north } }: { plate: HTMLImageElement; cut: Cut }) => {
      const whole = plate.getBoundingClientRect()
      const view = section.getBoundingClientRect()
      const from = Math.max(whole.left, view.left)
      const wide = Math.min(whole.right, view.right) - from
      const unit = width / whole.width
      const scale = 2
      canvas.style.left = `${from - plan.getBoundingClientRect().left}px`
      canvas.style.width = `${wide}px`
      canvas.style.height = `${whole.height}px`
      canvas.width = Math.round(wide * scale)
      canvas.height = Math.round(whole.height * scale)
      box = [left + (from - whole.left) * unit, 0, wide * unit, north]
    }
    const show = async (light: Light, theme: Theme) => {
      toned = theme
      await relief!.draw(light, theme, box)
      canvas.dataset.lit = ''
    }
    /** The rest: the light of now. */
    const rest = async () => {
      const is = wanted()
      if (!is || !relief || gone) return
      if (is.cut.name !== open) return start()
      const hour = hourAt(now(), APPLE_PARK)
      fit(is)
      await show(lightAt(hour.time, APPLE_PARK, is.theme), is.theme)
      say(words(hour, APPLE_PARK))
    }
    /** The day so far, in a second: it slows towards now and stops there. */
    const travel = () => {
      const is = wanted()
      if (!is) { arriving = false; return }
      const hour = hourAt(now(), APPLE_PARK)
      const from = sunrise(hour.time, APPLE_PARK)
      let t0 = 0
      let before = 0
      let slow = 0
      const step = async (t: number) => {
        t0 ||= t
        // A machine that cannot keep up goes straight to now.
        if (before && t - before > 50) slow += 1
        before = t
        const k = slow > 2 ? 1 : Math.min(1, (t - t0) / TRAVEL)
        await show(lightAt(from + (hour.time - from) * (1 - (1 - k) ** 2.2), APPLE_PARK, is.theme), is.theme)
        if (k < 1) { frame = requestAnimationFrame(step); return }
        arriving = false
        void rest()
      }
      frame = requestAnimationFrame(step)
    }
    /** The section's own motion says when: it is armed below the view, and then it runs. */
    const follow = new MutationObserver(() => {
      if (section.dataset.motion === 'run') { follow.disconnect(); timer = window.setTimeout(travel, AFTER) }
      else if (!section.dataset.motion) { follow.disconnect(); arriving = false; void rest() }
    })
    const start = async () => {
      const is = wanted()
      if (!is || open === is.cut.name) return
      open = is.cut.name
      try {
        await relief?.clear()
        relief = await openRelief(canvas, is.cut, APPLE_PARK, FILES)
        if (!relief || gone) return
        await relief.ready(is.theme)
        fit(is)
        if (section.dataset.motion === 'set') {
          arriving = true
          const hour = hourAt(now(), APPLE_PARK)
          await show(lightAt(sunrise(hour.time, APPLE_PARK), APPLE_PARK, is.theme), is.theme)
          say(words(hour, APPLE_PARK))
          follow.observe(section, { attributeFilter: ['data-motion'] })
        } else await rest()
      } catch { delete canvas.dataset.lit }
    }
    const near = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { near.disconnect(); void start() } }, { rootMargin: '150% 0px' })
    const again = () => { if (canvas.dataset.lit !== undefined && !document.hidden && !arriving) void rest() }
    const lost = () => { delete canvas.dataset.lit; say(null) }
    const dark = window.matchMedia('(prefers-color-scheme: dark)')
    const chosen = new MutationObserver(() => { if (wanted()?.theme !== toned) again() })

    near.observe(plan)
    const minute = window.setInterval(again, 60_000)
    window.addEventListener('resize', again)
    document.addEventListener('visibilitychange', again)
    dark.addEventListener('change', again)
    chosen.observe(document.documentElement, { attributeFilter: ['class', 'data-theme'] })
    canvas.addEventListener('webglcontextlost', lost)
    return () => {
      gone = true
      window.cancelAnimationFrame(frame)
      window.clearTimeout(timer)
      window.clearInterval(minute)
      near.disconnect()
      follow.disconnect()
      chosen.disconnect()
      window.removeEventListener('resize', again)
      document.removeEventListener('visibilitychange', again)
      dark.removeEventListener('change', again)
      canvas.removeEventListener('webglcontextlost', lost)
      relief?.close()
    }
  }, [at])

  return <canvas ref={ref} className={styles.lit} aria-hidden="true" />
}
