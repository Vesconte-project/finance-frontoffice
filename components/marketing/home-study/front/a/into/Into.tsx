'use client'

import Link from 'next/link'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useScrollRuntime } from '@/components/motion/ScrollRuntime'
import { listen, type Frame } from '../../../next/joints/field'
import { bearing, choose, clamp, ends, mix, part, share, soft, type Chosen, type Point } from '../../../next/joints/flight'
import styles from '../../../next/joints/Into.module.css'
import { placeIn } from './places'

/** Where the first section begins its own motion: when the middle of the place has come up to here, in heights of the view (Pen.tsx). The place has arrived a little before. */
const START = 0.62
/** From here, in parts of the way to the section, it is always open: the keyboard may stop it here, clear of the site's bar. */
const OPEN = 0.95
/** How much of the view the site's bar takes when it is there, with a little to spare. */
const BAR = 80
const WAY = [0, 1, 2, 3, 4]
/** The third way out is the bright one when the field has lit none of the links. */
const BRIGHT = 1

/**
 * The network becomes the place. As the reader leaves the first screen one point of the field grows, opens, and is the
 * place the first section shows; its links hold on to the rim and are drawn out as the page goes up. Everything follows
 * the scroll, down and up, and at both ends there is nothing left over: at the top the field is as it always is, at the
 * bottom the section is.
 *
 * There are two ways to open. When the section has the ground of the field, it comes in round the circle. When it has the
 * other one, as a city by day has for a reader in the dark, that would be a flash of grey: there the circle goes on
 * growing, with its edge, until it is the section, and the words come when it is whole.
 *
 * It wraps the first section and asks nothing of it: the plate is known by its file (places.ts), also when the reader has
 * gone to another place in the same section. A section it does not know stands as it is. One that waits until it is in
 * view to begin its own motion begins when it opens here, not under the field.
 *
 * With `stays` the links and the mark stand on the section when it has opened, and the mark is a link to the company's
 * page. It is for Apple alone, whose ring they were drawn for: on every other plate they would lie over the names.
 */
export default function Into({ children, stays }: { children: ReactNode; stays?: { symbol: string; company: string } }) {
  const ref = useRef<HTMLDivElement>(null)
  const [mark, setMark] = useState<string | null>(null)
  const stay = Boolean(stays)
  const { reducedMotion, runtime } = useScrollRuntime()

  useEffect(() => {
    const root = ref.current
    const field = document.querySelector<HTMLCanvasElement>('#hc-bg')
    if (!root || !field) return
    const find = <T extends Element>(name: string) => root.querySelector<T>(`[data-part="${name}"]`)!
    const place = find<HTMLElement>('place'), sky = find<HTMLElement>('sky'), disc = find<HTMLElement>('disc'), relief = find<HTMLElement>('relief'), over = disc.parentElement!
    const all = find<SVGGElement>('all'), core = find<SVGCircleElement>('core'), rim = find<SVGCircleElement>('rim')
    const tag = root.querySelector<HTMLElement>('[data-part="tag"]')
    const [halos, links, dots, names] = ['halo', 'link', 'dot', 'name'].map((name) => Array.from(root.querySelectorAll<SVGElement>(`[data-part="${name}"]`)))
    const set = (element: SVGElement, values: Record<string, number>) => {
      for (const name in values) element.setAttribute(name, values[name].toFixed(name === 'opacity' ? 3 : 2))
    }

    let circle = { x: 0, y: 0, r: 1 }
    let top = 1
    let width = 1
    /** When the circle has its size, when the section is open round it, and when it has gone. */
    let land = 0.66
    let opens = 0.74
    let gone = 0.78
    /** How far the circle grows when the section's ground is not the field's, or nothing when it is. */
    let grows = 0
    /** How long the mark is. */
    let long = 0
    let ways: Point[] = []
    let phase: 'first' | 'between' | 'arrived' | null = null
    let chosen: Chosen | null = null
    let taken: number[] = []
    let count = 0
    /** Whether the point that grows carries the company's own mark in the field. */
    let own = false
    /** The section the disc holds a copy of, as it is now. */
    let composed: Element | null = null
    /** Whether that copy is without names which the section has, or will have as soon as its motion runs. */
    let silent = false
    /** Where a copy is made without its pictures being fetched: cloned in the page, those of the other theme and the other widths would be too. */
    const aside = document.implementation.createHTMLDocument()
    let last = WAY.map(() => ({ line: 0, dot: 0, size: 4.5 }))
    let stop = () => {}

    /** The pictures of this theme and this width. */
    const pictures = () => Array.from(place.querySelectorAll('img')).filter((picture) => picture.getClientRects().length > 0)
    const plate = () => {
      for (const picture of pictures()) {
        const found = placeIn(picture)
        if (found) return { picture, ...found }
      }
      return null
    }

    /** Where everything is, on the page and in the section. */
    const measure = () => {
      const found = plate()
      if (found?.mark !== mark) setMark(found?.mark ?? null)
      if (!found || found.mark !== mark) return false
      const box = root.getBoundingClientRect(), on = found.picture.getBoundingClientRect()
      // From the section's own corner, because it may be held below the view.
      const held = place.getBoundingClientRect()
      width = box.width
      long = tag?.offsetWidth ?? 0
      top = Math.max(1, box.top + window.scrollY)
      circle = { x: on.left - held.left + found.at.x * on.width, y: on.top - held.top + found.at.y * on.width, r: found.at.r * on.width }
      ways = ends(circle, width)
      const ground = (element: Element) => getComputedStyle(element).getPropertyValue('--bg').trim()
      const high = Math.min(place.offsetHeight, window.innerHeight)
      grows = ground(place.querySelector('section') ?? place) === ground(root) ? 0 : 1.02 * Math.hypot(Math.max(circle.x, width - circle.x), Math.max(circle.y, high - circle.y))
      land = clamp(1 + (circle.y - START * window.innerHeight) / top - 0.12, 0.4, grows ? 0.58 : 0.66)
      opens = grows ? 0.9 : land + 0.08
      gone = grows ? OPEN : land + 0.12
      all.setAttribute('transform', `translate(0 ${(box.top - sky.getBoundingClientRect().top).toFixed(2)})`)
      Object.assign(relief.style, { left: `${circle.r - circle.x}px`, top: `${circle.r - circle.y}px`, width: `${width}px`, transformOrigin: `${circle.x}px ${circle.y}px` })
      Object.assign(disc.style, { left: `${circle.x - circle.r}px`, top: `${circle.y - circle.r}px`, width: `${2 * circle.r}px`, height: `${2 * circle.r}px` })
      if (tag) Object.assign(tag.style, { left: `${circle.x}px`, top: `${circle.y}px` })
      if (phase !== 'arrived' && !reducedMotion && composed !== place.firstElementChild) compose()
      return true
    }

    /**
     * What is in the circle: the section as it stands at this moment, copied, so that the two are one picture when it opens.
     * Without the names of a city and their lines: the rim would cut through them.
     */
    const compose = () => {
      composed = place.firstElementChild
      // The place is what the reader sees next, so its pictures are not left for later. Those of the other theme are.
      const held = place.getBoundingClientRect()
      for (const picture of pictures()) if (picture.getBoundingClientRect().top - held.top < circle.y + circle.r) picture.loading = 'eager'
      const copy = aside.importNode(composed!, true) as HTMLElement
      const names = copy.querySelectorAll('svg[data-city], [data-cut]')
      names.forEach((name) => name.remove())
      silent = names.length > 0 || copy.matches(':is([data-play="wait"], :has([data-play="wait"]))')
      for (const element of [copy, ...copy.querySelectorAll<HTMLElement>('[id], [data-play], [data-motion]')]) {
        element.removeAttribute('id')
        // In the middle of its motion it is copied as it will be.
        for (const motion of ['play', 'motion']) if (element.dataset[motion] === 'run') delete element.dataset[motion]
      }
      relief.replaceChildren(copy)
    }

    /** The links, from the rim to their points. `held` is how much of each is there. The rim that has grown past the section's upper edge ends at that edge. */
    const draw = (centre: Point, r: number, to: Point[], held: { line: number; dot: number; size: number }[]) => {
      WAY.forEach((at) => {
        const { x, y } = to[at]
        const far = Math.max(1, Math.hypot(x - centre.x, y - centre.y))
        const dx = (x - centre.x) / far, dy = (y - centre.y) / far
        const from = (r > circle.r && dy < 0 ? Math.min(r, centre.y / -dy) : r) + Math.min(3, r / 12)
        const there = far > from ? 1 : 0
        const line = { x1: centre.x + dx * from, y1: centre.y + dy * from, x2: x, y2: y, opacity: held[at].line * there }
        set(halos[at], line)
        set(links[at], line)
        set(dots[at], { cx: x, cy: y, r: held[at].size, opacity: held[at].dot * there })
      })
    }

    /** The mark beside the place: `turned` from where the field writes it, to the right of its point, up along the rim. */
    const label = (centre: Point, r: number, turned: number, opacity: number) => {
      if (!tag) return
      const angle = -0.62 * turned, away = r + mix(4, 22, turned), across = away * Math.cos(angle)
      // Where the window ends too soon for it, it goes on up the rim.
      const least = Math.min(across, mix(across, width - 12 - long - centre.x, turned))
      const up = Math.sqrt(Math.max(0, away ** 2 - least ** 2))
      tag.style.transform = `translate(${(centre.x - circle.x + least).toFixed(2)}px, ${(centre.y - circle.y - up).toFixed(2)}px) translateY(-50%) scale(${mix(11 / 15, 1, turned).toFixed(4)})`
      tag.style.opacity = opacity.toFixed(3)
      tag.style.setProperty('--awake', turned.toFixed(3))
    }

    /** How much of the section is there. Until it opens it is held below the view: nothing in it is met there, and its own motion does not begin unseen. */
    const show = (much: number) => {
      place.style.opacity = much < 1 ? much.toFixed(3) : ''
      place.style.translate = much > 0 ? '' : '0 100vh'
    }

    const quiet = (is: boolean, said = 0) => {
      place.toggleAttribute('data-quiet', is)
      if (is) place.style.setProperty('--said', soft(said).toFixed(3))
    }

    const arrive = () => {
      stop()
      stop = () => {}
      phase = 'arrived'
      composed = null
      show(1)
      quiet(false)
      disc.style.visibility = 'hidden'
      over.removeAttribute('data-wider')
      sky.style.visibility = stay ? '' : 'hidden'
      set(core, { opacity: 0 })
      set(rim, { opacity: 0 })
      if (!chosen) {
        last = WAY.map(() => ({ line: 1, dot: 1, size: 4.5 }))
        links.forEach((link, at) => link.toggleAttribute('data-bright', at === BRIGHT))
      }
      all.style.setProperty('--awake', '1')
      draw(circle, circle.r, ways, last)
      label(circle, circle.r, 1, stay ? 1 : 0)
    }

    const leave = () => {
      stop()
      stop = () => {}
      phase = 'first'
      chosen = null
      show(0)
      disc.style.visibility = sky.style.visibility = 'hidden'
      label(circle, circle.r, 1, 0)
    }

    const told = ({ dots: points, links: drawn, pen }: Frame) => {
      const scrolled = window.scrollY, t = scrolled / top
      if (t >= 1) return arrive()
      if (scrolled <= 0.5) return leave()
      const down = root.getBoundingClientRect().top

      if (!chosen || count !== points.length) {
        const words = document.querySelector('[data-field-obstacle]')?.getBoundingClientRect() ?? null
        const next = choose({ dots: points, links: drawn, pen }, mark ?? '', { width, height: window.innerHeight }, { x: circle.x + width * 0.06, y: window.innerHeight * 0.66 }, words)
        if (!next) return
        chosen = next
        count = points.length
        const middle = points[next.at]
        own = middle.name !== null
        taken = share(next.near.map(({ at }) => bearing(middle, points[at])), ways.map((way) => bearing(circle, way)))
        const lit = Math.max(...next.near.map(({ light }) => light))
        const bright = taken[lit > 0 ? next.near.findIndex(({ light }) => light === lit) : taken.reduce((best, way, order) => (Math.abs(way - BRIGHT) < Math.abs(taken[best] - BRIGHT) ? order : best), 0)]
        links.forEach((link, at) => link.toggleAttribute('data-bright', at === bright))
        names.forEach((name) => { name.textContent = '' })
        next.near.forEach(({ at }, order) => {
          const { colour, name, font } = points[at], way = taken[order]
          dots[way].style.fill = colour
          names[way].textContent = name
          names[way].style.font = font
          names[way].style.fill = colour === middle.colour ? '' : colour
        })
      }

      const { at, near } = chosen
      const k = part(0.03, land, t), open = part(land, opens, t), closed = part(opens, gone, t)
      const wake = soft(part(0, 0.08, t)), go = soft(k)
      const onPage = ({ x, y }: Point) => ({ x, y: y - down })
      const middle = points[at]
      const from = onPage(middle)
      const centre = { x: mix(from.x, circle.x, go), y: mix(from.y, circle.y, go) }
      const small = mix(middle.r, Math.max(5, middle.r), wake)
      const r = open && grows ? mix(circle.r, grows, open ** 1.4) : mix(small, circle.r, go ** 2.2)

      const to = ways.map((way) => ({ ...way }))
      const held = WAY.map(() => ({ line: 0, dot: 0, size: 4.5 }))
      const kept = stay ? 1 : 1 - (grows ? part(0.5, 1, open) : open)
      near.forEach((link, order) => {
        const way = taken[order], point = points[link.at], start = onPage(point)
        const end = { x: mix(start.x, ways[way].x, go), y: mix(start.y, ways[way].y, go) }
        const away = Math.hypot(end.x - centre.x, end.y - centre.y) || 1, least = r * 1.12 + 14 * k
        if (away < least) {
          end.x = centre.x + ((end.x - centre.x) * least) / away
          end.y = centre.y + ((end.y - centre.y) * least) / away
        }
        to[way] = end
        held[way] = { line: mix(link.alpha, 1, wake) * kept, dot: mix(point.alpha, 1, wake) * kept, size: mix(point.r, clamp(point.r, 4.5, 7), wake) }
        set(names[way], { x: end.x + held[way].size + 4, y: end.y + 3, opacity: point.said * kept })
      })
      draw(centre, r, to, held)
      last = held

      const opened = part(7, 28, r)
      set(core, { cx: centre.x, cy: centre.y, r, opacity: mix(middle.alpha, 1, wake) * (1 - part(12, 34, r)) })
      all.style.setProperty('--awake', wake.toFixed(3))
      set(rim, { cx: centre.x, cy: centre.y, r, opacity: part(5, 14, r) * (1 - part(70, 170, r)) * (1 - open) })
      if (closed < 1 && !composed) compose()
      if (closed >= 1) composed = null
      disc.style.visibility = closed < 1 ? 'visible' : 'hidden'
      disc.style.opacity = (opened * (1 - closed)).toFixed(3)
      disc.style.transform = `translate(${(centre.x - circle.x).toFixed(2)}px, ${(centre.y - circle.y).toFixed(2)}px) scale(${(r / circle.r).toFixed(5)})`
      // Past its size the circle opens wider on a place that stands still, and only the section's own ground is covered.
      const wider = r > circle.r
      relief.style.transform = wider ? `scale(${(circle.r / r).toFixed(5)})` : ''
      over.toggleAttribute('data-wider', wider)
      // Going back up, the section's own names have left before the mark returns.
      label(centre, r, own ? soft(part(0, 0.5, k)) : 1, (own ? mix(middle.said, 1, wake) : part(0.35, 0.65, k)) * (stay ? 1 : 1 - part(0, grows ? 0.12 : 0.3, open)))
      show(grows ? Math.floor(open) : soft(open))
      // The circle, if it has no names, lies over some of the section's until it has gone. They come as it goes, whole.
      quiet(silent && !stay && !grows && closed < 1, closed)
      sky.style.removeProperty('visibility')

      // In the field itself: the points that have left are taken out with their links, and the links are drawn again to where they are now.
      const moved = new Map([[at, centre] as const, ...near.map((link, order) => [link.at, to[taken[order]]] as const)].map(([index, { x, y }]) => [`${points[index].x},${points[index].y}`, { x, y: y + down }]))
      const theirs = drawn.flatMap((link) => {
        const a = moved.get(`${link.ax},${link.ay}`), b = moved.get(`${link.bx},${link.by}`)
        return a || b ? [{ ...link, a, b }] : []
      })
      pen.globalCompositeOperation = 'destination-out'
      pen.globalAlpha = 1
      pen.strokeStyle = pen.fillStyle = '#000'
      pen.lineWidth = 3
      pen.beginPath()
      for (const { ax, ay, bx, by, a, b } of theirs) {
        // Not over the point at the other end.
        const length = Math.hypot(bx - ax, by - ay) || 1, keep = Math.min(0.5, 3 / length)
        pen.moveTo(a ? ax : mix(ax, bx, keep), a ? ay : mix(ay, by, keep))
        pen.lineTo(b ? bx : mix(bx, ax, keep), b ? by : mix(by, ay, keep))
      }
      pen.stroke()
      const unsay = ({ x, y, r: size, name, font }: (typeof points)[number]) => {
        if (!name) return
        pen.font = font
        pen.fillText(name, x + size + 4, y + 3)
        pen.strokeText(name, x + size + 4, y + 3)
      }
      for (const point of [middle, ...near.map((link) => points[link.at])]) {
        pen.beginPath()
        pen.arc(point.x, point.y, point.r + 1, 0, 7)
        pen.fill()
        unsay(point)
      }
      // The field's own point of that name, when it stands where it could not be the one: a page does not say one name on two.
      pen.globalAlpha = wake
      points.forEach((point, index) => { if (point.name === mark && index !== at) unsay(point) })
      pen.globalCompositeOperation = 'source-over'
      const hub = moved.get(`${middle.x},${middle.y}`)
      for (const { ax, ay, bx, by, alpha, light, a = { x: ax, y: ay }, b = { x: bx, y: by } } of theirs) {
        // The place's own links are above the section already, five of them. A fund's light on them is still the field's, as is a sixth link, and both go as those brighten.
        const own = a === hub || b === hub
        if (own && !light && moved.has(a === hub ? `${bx},${by}` : `${ax},${ay}`)) continue
        if (light) {
          const [start, end] = light.x === ax && light.y === ay ? [a, b] : [b, a]
          const colours = pen.createLinearGradient(start.x, start.y, end.x, end.y)
          light.stops.forEach(([where, colour]) => colours.addColorStop(where, colour))
          pen.strokeStyle = colours
        } else pen.strokeStyle = middle.colour
        pen.globalAlpha = own ? (light ? 1 : alpha) * (1 - wake) : light ? 1 : Math.max(alpha, 0.2 * wake)
        pen.lineWidth = light?.width ?? 1
        pen.beginPath()
        pen.moveTo(a.x, a.y)
        pen.lineTo(b.x, b.y)
        pen.stroke()
      }
    }

    const follow = () => {
      const scrolled = window.scrollY
      if (scrolled <= 0.5) { if (phase !== 'first') leave() }
      else if (scrolled / top >= 1 || reducedMotion) { if (phase !== 'arrived') arrive() }
      else if (phase !== 'between') {
        if (phase === 'arrived' && !measure()) return
        phase = 'between'
        stop = listen(field, told)
      }
    }
    const again = () => {
      if (!measure()) return
      if (reducedMotion) return arrive()
      const was = phase
      phase = null
      if (was === 'between') { stop(); chosen = null }
      follow()
    }
    const resized = () => { composed = null; again() }
    const loaded = () => { if (phase === 'between') measure(); else again() }
    /**
     * The keyboard goes to what is seen. What it reaches in the section is let go from below the view first, or the browser
     * would follow it down there, and is then brought where it is clear of the bar and the section stays open.
     */
    const bring = (target: Element) => {
      show(1)
      quiet(false)
      const { top: from, bottom, height } = target.getBoundingClientRect(), low = OPEN * top, view = window.innerHeight
      const least = window.scrollY > low + 1 ? BAR : 0
      if (window.scrollY >= low - 1 && from >= least && bottom <= view + 1) return
      runtime.scrollTo(Math.max(low, from + window.scrollY - clamp(view - height - 24, BAR, 0.7 * view)), { smooth: false })
    }
    const reached = ({ target }: FocusEvent) => {
      if (!(target instanceof Element) || !target.matches(':focus-visible')) return
      bring(target)
      // The browser has its own idea of where to go, before this or after it.
      window.requestAnimationFrame(() => { if (document.activeElement === target) bring(target) })
    }

    // The layers have to be there to be measured.
    root.dataset.live = ''
    if (!measure()) { delete root.dataset.live; return }
    const unsubscribe = runtime.subscribeScroll(follow)
    follow()
    if (reducedMotion) arrive()
    window.addEventListener('resize', resized)
    place.addEventListener('load', loaded, true)
    root.addEventListener('focusin', reached)
    return () => {
      stop()
      unsubscribe()
      window.removeEventListener('resize', resized)
      place.removeEventListener('load', loaded, true)
      root.removeEventListener('focusin', reached)
      show(1)
      quiet(false)
      delete root.dataset.live
    }
  }, [mark, reducedMotion, runtime, stay])

  return (
    <div ref={ref} className={styles.into}>
      <div className={styles.sky} data-part="sky" aria-hidden="true">
        <svg width="100%" height="100%">
          <g data-part="all">
            {WAY.map((at) => <line key={at} data-part="halo" className={styles.halo} opacity="0" />)}
            {WAY.map((at) => <line key={at} data-part="link" className={styles.link} opacity="0" />)}
            {WAY.map((at) => <circle key={at} data-part="dot" className={styles.dot} opacity="0" />)}
            {WAY.map((at) => <text key={at} data-part="name" className={styles.name} opacity="0" />)}
            <circle data-part="core" className={styles.core} opacity="0" />
            <circle data-part="rim" className={styles.rim} opacity="0" />
          </g>
        </svg>
      </div>
      <div className={styles.over}>
        <div className={styles.disc} data-part="disc" aria-hidden="true" inert><div className={styles.relief} data-part="relief" /></div>
        {stays
          ? <Link prefetch={false} className={styles.tag} data-part="tag" href={`/stocks/${stays.symbol}`} aria-label={`${stays.company}, ${stays.symbol}`}>{stays.symbol}</Link>
          : <span className={styles.tag} data-part="tag" aria-hidden="true">{mark}</span>}
      </div>
      <div data-part="place" className={styles.place}>{children}</div>
    </div>
  )
}
