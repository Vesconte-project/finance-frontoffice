'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useScrollRuntime } from '@/components/motion/ScrollRuntime'
import Browser from './Browser'
import styles from './Journey.module.css'

/** `bar`: the window is folded to its address and the drawing is seen alone. `open`: the page is in it. */
export type State = 'before' | 'bar' | 'open' | 'past'
type Now = { at: number; open: boolean; stands: boolean; swap: boolean; played: string }
type Journey = Now & { still: boolean; low: boolean; go: (at: number) => void; count: number }

/** Below this height the window has no room to stay in front, and every place keeps its own (Journey.module.css). */
const ROOM = '(min-height: 600px)'
/** All in heights of the view, from where a place has filled it: when the page unfolds, and how long after the hold it stays. */
const OPENS = 0.14
const FOLDS = 0.05

const Context = createContext<Journey | null>(null)

function useJourney() {
  const journey = useContext(Context)
  if (!journey) throw new Error('A stop stands in a journey')
  return journey
}

/**
 * What a stop knows of the way: its state, whether its place stands behind the window, whether its motion has begun, and
 * whether there is none. The page comes from the server with every story at its end, for readers without scripts; until
 * `play` a stop puts its own at the beginning.
 */
export function useStop(at: number) {
  const { at: now, open, stands, played, still, low, go } = useJourney()
  const state: State = at < now ? 'past' : at > now ? 'before' : open ? 'open' : 'bar'
  // Where every place keeps its own window, all of them are open.
  return { state: low ? 'open' as State : state, stands: low || (at === now && stands), play: still || played.includes(String(at)), still, go }
}

/**
 * One window stays in front and the places go past behind it. When a place has come to rest the page unfolds from the bar;
 * before the place leaves, the window folds again and the next address is written in it. The scroll itself is never
 * touched: it only says where the reader is. `joined`: the window stays open from the stop before to this one.
 */
export default function Journey({ children, count, joined }: { children: ReactNode; count: number; joined: readonly number[] }) {
  const ref = useRef<HTMLDivElement>(null)
  const { reducedMotion, runtime } = useScrollRuntime()
  const [now, setNow] = useState<Now>({ at: -1, open: false, stands: false, swap: false, played: '' })
  const [low, setLow] = useState(false)
  const still = reducedMotion || low

  useEffect(() => {
    const room = window.matchMedia(ROOM)
    const told = () => setLow(!room.matches)
    told()
    room.addEventListener('change', told)
    return () => room.removeEventListener('change', told)
  }, [])

  useEffect(() => {
    const root = ref.current
    if (!root) return
    const places = Array.from(root.querySelectorAll<HTMLElement>('[data-place]'))
    const follow = () => {
      const view = window.innerHeight
      const gone = places.map((place) => -place.getBoundingClientRect().top / view)
      const holds = places.map((place) => place.offsetHeight / view - 1)
      let at = -1
      gone.forEach((far, index) => { if (far >= (index ? -0.5 : -0.01)) at = index })
      const far = at < 0 ? 0 : gone[at]
      // On a phone the words stand where the site's bar comes down when one goes up (Journey.module.css).
      root.toggleAttribute('data-within', gone[0] > 0 && gone[gone.length - 1] < holds[holds.length - 1] + 0.5)
      const from = joined.includes(at) ? -1 : OPENS
      const to = at === places.length - 1 || joined.includes(at + 1) ? 9 : holds[at] + FOLDS
      const open = at >= 0 && far >= from && far <= to
      const stands = at >= 0 && far >= -0.04 && far <= holds[at] + 0.02
      const plays = open && far >= (joined.includes(at) ? -0.04 : OPENS)
      setNow((was) => {
        const played = plays && !was.played.includes(String(at)) ? was.played + at : was.played
        if (was.at === at && was.open === open && was.stands === stands && was.played === played) return was
        return { at, open, stands, played, swap: was.at === at ? was.swap && was.open === open : was.open && open }
      })
    }
    follow()
    const unsubscribe = runtime.subscribeScroll(follow)
    window.addEventListener('resize', follow)
    return () => {
      unsubscribe()
      window.removeEventListener('resize', follow)
    }
  }, [joined, runtime])

  const go = useCallback((at: number) => {
    const place = ref.current?.querySelectorAll<HTMLElement>('[data-place]')[at]
    if (!place) return
    const rest = Math.max(OPENS + 0.04, (place.offsetHeight / window.innerHeight - 1) / 2)
    runtime.scrollTo(place.getBoundingClientRect().top + window.scrollY + (low ? 0 : rest * window.innerHeight), { smooth: !reducedMotion })
  }, [low, reducedMotion, runtime])

  const journey = useMemo(() => ({ ...now, still, low, go, count }), [count, go, low, now, still])
  return (
    <Context.Provider value={journey}>
      <div ref={ref} className={styles.travel} style={{ '--stops': count } as React.CSSProperties} data-swap={now.swap ? '' : undefined} data-still={still ? '' : undefined}>{children}</div>
    </Context.Provider>
  )
}

type StopProps = {
  at: number
  /** The end of the address, as the site has it. */
  address: string
  /** What the window shows, for those who hear it. */
  label: string
  title: string
  place: ReactNode
  words: ReactNode
  credit: ReactNode
  /** Over the whole view, in front of the window. */
  front?: ReactNode
  children: ReactNode
}

/** One place and the page that stands in front of it. */
export function Stop({ at, address, label, title, place, words, credit, front, children }: StopProps) {
  const ref = useRef<HTMLElement>(null)
  const { at: now, open, still, count } = useJourney()
  const { state } = useStop(at)
  const { runtime } = useScrollRuntime()

  /** The keyboard goes to what is seen: the page is brought to where this place stands still and its window is open. */
  const reached = ({ target }: React.FocusEvent) => {
    if (still || (now === at && open) || !target.matches(':focus-visible')) return
    const bring = () => {
      const stand = ref.current?.querySelector('[data-place]')
      if (stand) runtime.scrollTo(stand.getBoundingClientRect().top + window.scrollY + (OPENS + 0.04) * window.innerHeight, { smooth: false })
    }
    bring()
    // The browser has its own idea of where to go, before this or after it.
    window.requestAnimationFrame(() => { if (document.activeElement === target) bring() })
  }

  return (
    <section ref={ref} className={styles.stop} aria-labelledby={title} data-state={state} onFocus={reached} style={{ '--row': at + 1, '--over': at + 1 } as React.CSSProperties}>
      <div className={styles.place} data-place data-first={at === 0 ? '' : undefined} data-last={at === count - 1 ? '' : undefined}>
        <div className={styles.view}>
          <div className={styles.ground}>
            {place}
            {words}
          </div>
          <div className={styles.foot}>{credit}</div>
        </div>
      </div>
      <div className={styles.pane}>
        <Browser address={address} label={label} here={state === 'bar' || state === 'open'} still={still}>{children}</Browser>
        {front}
      </div>
    </section>
  )
}
