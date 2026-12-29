'use client'

import { useCallback, useSyncExternalStore } from 'react'
import { useRouter } from 'next/navigation'
import { useScrollRuntime } from '@/components/motion/ScrollRuntime'
import { DISPLAY_CURRENCY_PARAM, displayCurrencyCode, withDisplayCurrency } from '@/lib/display-currency'
import { arrive, decoded, endLateArrival, inView, onlyBeingBuilt, targetOnPage, type ArrivalTarget, type Glide, type JumpOutcome, type Shown } from './arrival'
import { jumpIsOnItsWay, readJumpState, setJumpOnItsWay, setJumpState, subscribeJumpState, writePlace } from './jump-trail'

type JumpOptions = { onLate?: (outcome: JumpOutcome) => void; show?: Shown }

const address = () => `${window.location.pathname}${window.location.search}${window.location.hash}`
/** Opens another page. The router keeps the place a page was first opened at and would add the next one to it: it gets none, and
 * `HashArrival` writes it, or the jump once it is in place where a page has none. */
const openPage = (router: ReturnType<typeof useRouter>, href: string) => router.push(href.split('#')[0]!, { scroll: false })
const pathOf = (href: string) => new URL(href, window.location.origin).pathname
/** Adds the address to the history as if from `top`: the browser returns there with its own Back. */
function leaveFrom(top: number, to: string) {
  const arrived = window.scrollY
  window.scrollTo({ top, behavior: 'instant' })
  window.history.pushState(null, '', to)
  window.scrollTo({ top: arrived, behavior: 'instant' })
}
const jumpAddress = (href: string) => {
  const { pathname, hash } = new URL(href, window.location.origin)
  return `${pathname}${hash}`
}

/** A place by its address, a path and the id of an element. `absent`: the page on screen does not have it. */
type JumpPlace = { href: string; absent?: boolean }

/**
 * Jumps to the places of a page, and back.
 *
 * `go` takes the reader to a place, keeping the display currency and nothing else of the query, and
 * answers once it is in place; the reader's scroll, Esc or another jump cancels it. After a `timeout`, `onLate` hears how it ended if the place shows after all.
 * `show: 'block'` brings the chapter's main block, not its heading, to the top of what can be seen.
 * `back` returns to where the last jump started, at the same height, and `canGoBack` says whether
 * the reader is still where that jump left them.
 */
export function usePageJump() {
  const router = useRouter()
  const { reducedMotion, runtime } = useScrollRuntime()
  const { trail } = useSyncExternalStore(subscribeJumpState, readJumpState, readJumpState)

  const travel = useCallback((href: string, target: ArrivalTarget, open: () => void) => {
    const path = pathOf(href)
    if (path === window.location.pathname) {
      const glide: Glide = (top, smooth) => runtime.scrollTo(top, { smooth: smooth && !reducedMotion })
      return arrive(decoded(path), target, glide)
    }
    // Asked for twice before the page opens, it is opened once.
    const opening = jumpIsOnItsWay(href)
    setJumpOnItsWay(href)
    const arrival = arrive(decoded(path), target)
    if (!opening) open()
    void arrival.outcome.then((result) => {
      if (result === 'timeout' && jumpIsOnItsWay(href)) setJumpOnItsWay(href, true)
    })
    return arrival
  }, [reducedMotion, runtime])

  const go = useCallback(async ({ href, absent }: JumpPlace, { onLate, show }: JumpOptions = {}): Promise<JumpOutcome> => {
    if (absent) return 'not_on_this_page'
    const { trail: steps } = readJumpState()
    const currency = displayCurrencyCode(new URLSearchParams(window.location.search).get(DISPLAY_CURRENCY_PARAM))
    const step = { from: address(), top: window.scrollY, to: withDisplayCurrency(href, currency) }
    const id = href.split('#')[1]!
    const here = pathOf(step.to) === window.location.pathname
    const target = here ? targetOnPage(id) : null
    if (target && inView(target, show)) {
      endLateArrival()
      return onlyBeingBuilt(target) ? 'empty' : 'already_visible'
    }
    if (!here && !jumpIsOnItsWay(step.to)) setJumpState({ trail: [...steps, step] })
    const { outcome, late } = travel(step.to, { id, show }, () => openPage(router, step.to))
    const arrived = (result: JumpOutcome) => {
      if (here && (result === 'done' || result === 'empty')) {
        if (step.to !== step.from) leaveFrom(step.top, step.to)
        setJumpState({ trail: [...readJumpState().trail, step] })
      } else if (result === 'done' || result === 'empty') writePlace(step.to)
      return result
    }
    void late.then((result) => onLate?.(arrived(result)))
    return arrived(await outcome)
  }, [router, travel])

  const back = useCallback(async (): Promise<JumpOutcome> => {
    const { trail: steps } = readJumpState()
    const step = steps.at(-1)
    if (!step) return 'already_visible'
    setJumpState({ trail: steps.slice(0, -1) })
    const here = pathOf(step.from) === window.location.pathname
    const open = () => {
      if (address() === step.to && step.to !== step.from) window.history.back()
      else if (address() === step.from) return
      else if (here) router.push(step.from, { scroll: false })
      else openPage(router, step.from)
    }
    const { outcome } = travel(step.from, { top: step.top }, open)
    if (here) open()
    return outcome
  }, [router, travel])

  const last = trail.at(-1)
  const canGoBack = last !== undefined && jumpAddress(last.to) === jumpAddress(address())
  return { canGoBack, go, back }
}
