'use client'

import { createContext, useContext, useEffect, useMemo, useSyncExternalStore, type ReactNode } from 'react'
import Lenis from 'lenis'
import { PLACE_KEPT_EVENT } from '@/components/page-room/place-kept'
import type { SceneTools } from './scroll-scenes'
import { scrollMotionTokens, type ScrollExperienceProfile } from './scroll-tokens'

type ScrollFrame = {
  direction: -1 | 0 | 1
  progress: number
  scroll: number
  velocity: number
}

type ScrollSceneContext = SceneTools & { lenis: Lenis }

type SceneSetup = (context: ScrollSceneContext) => void | (() => void)
type SceneRegistration = {
  cleanup: (() => void) | null
  setup: SceneSetup
}

class ScrollRuntimeController {
  private lenis: Lenis | null = null
  /** Of the scenes that are on the page. While there are any their clock moves the page too, so that both move in one frame. */
  private tools: SceneTools | null = null
  private registered = false
  private stopClock = () => {}
  /** Starts the clock again for a page that was still. */
  private wake = () => {}
  private defaultProfile: ScrollExperienceProfile
  private lockIds = new Set<number>()
  private nextId = 1
  private profileIds = new Map<number, ScrollExperienceProfile>()
  private refreshFrame = 0
  private scenes = new Map<number, SceneRegistration>()
  private scrollListeners = new Set<(frame: ScrollFrame) => void>()

  constructor(defaultProfile: ScrollExperienceProfile) {
    this.defaultProfile = defaultProfile
  }

  activate(lenis: Lenis) {
    this.deactivate()
    this.lenis = lenis
    this.startClock()
    this.scenes.forEach((registration) => this.runScene(registration))
    if (this.lockIds.size > 0) lenis.stop()
    this.requestRefresh()
  }

  deactivate() {
    if (this.refreshFrame) {
      window.cancelAnimationFrame(this.refreshFrame)
      this.refreshFrame = 0
    }
    this.scenes.forEach((registration) => {
      registration.cleanup?.()
      registration.cleanup = null
    })
    this.stopClock()
    this.lenis = null
  }

  registerScene(tools: SceneTools, setup: SceneSetup) {
    if (!this.tools) {
      this.tools = tools
      if (this.registered) tools.ScrollTrigger.enable()
      else tools.gsap.registerPlugin(tools.ScrollTrigger)
      this.registered = true
      this.startClock()
    }
    const id = this.nextId++
    const registration: SceneRegistration = { cleanup: null, setup }
    this.scenes.set(id, registration)
    this.runScene(registration)

    return () => {
      registration.cleanup?.()
      registration.cleanup = null
      this.scenes.delete(id)
      if (this.scenes.size || !this.tools) return
      // The last one has left: its library asks for a frame after another until it is told to stop.
      this.tools.ScrollTrigger.disable(false)
      this.tools = null
      this.startClock()
    }
  }

  subscribeScroll(listener: (frame: ScrollFrame) => void) {
    this.scrollListeners.add(listener)
    if (typeof window !== 'undefined') listener(this.nativeFrame())
    return () => this.scrollListeners.delete(listener)
  }

  emitScroll(frame: ScrollFrame) {
    if (this.lenis) this.tools?.ScrollTrigger.update()
    this.scrollListeners.forEach((listener) => listener(frame))
  }

  emitNativeScroll() {
    this.emitScroll(this.nativeFrame())
  }

  /**
   * Scrolls the page. Where Lenis drives it, through Lenis: a native
   * window.scrollTo while a Lenis animation is in flight (a wheel turn still
   * settling) is undone on its next frame. A locked page stays where it is, unless
   * `locked` is true: for what keeps the content still, not for what moves the reader.
   */
  scrollTo(top: number, { smooth, locked = false }: { smooth: boolean; locked?: boolean }) {
    const { lenis } = this
    if (lenis) {
      this.wake()
      lenis.scrollTo(top, { immediate: !smooth, force: locked })
    }
    else window.scrollTo({ top, behavior: smooth ? 'smooth' : 'auto' })
  }

  acquireLock() {
    const id = this.nextId++
    let released = false
    this.lockIds.add(id)
    this.lenis?.stop()

    return () => {
      if (released) return
      released = true
      this.lockIds.delete(id)
      if (this.lockIds.size === 0) this.lenis?.start()
    }
  }

  registerProfile(profile: ScrollExperienceProfile) {
    const id = this.nextId++
    this.profileIds.set(id, profile)
    this.syncProfileAttribute()

    return () => {
      this.profileIds.delete(id)
      this.syncProfileAttribute()
    }
  }

  requestRefresh() {
    if (!this.lenis || !this.tools || this.refreshFrame) return
    this.refreshFrame = window.requestAnimationFrame(() => {
      this.refreshFrame = 0
      this.tools?.ScrollTrigger.refresh()
    })
  }

  syncProfileAttribute() {
    if (typeof document === 'undefined') return
    const profiles = Array.from(this.profileIds.values())
    document.documentElement.dataset.scrollProfile = profiles.at(-1) ?? this.defaultProfile
  }

  private nativeFrame(): ScrollFrame {
    const scroll = window.scrollY
    const limit = Math.max(0, document.documentElement.scrollHeight - window.innerHeight)
    return {
      direction: 0,
      progress: limit > 0 ? scroll / limit : 0,
      scroll,
      velocity: 0,
    }
  }

  private runScene(registration: SceneRegistration) {
    if (!this.lenis || !this.tools) return
    registration.cleanup?.()
    registration.cleanup = registration.setup({ ...this.tools, lenis: this.lenis }) ?? null
  }

  /** While the page is still no frame is asked for: each one is work for the browser, and the view a reader chose is drawn between them. */
  private startClock() {
    this.stopClock()
    const { lenis } = this
    if (!lenis) return
    const move = () => lenis.raf(performance.now())
    if (this.tools) {
      const { ticker } = this.tools.gsap
      ticker.add(move)
      ticker.lagSmoothing(0)
      this.wake = () => {}
      this.stopClock = () => {
        ticker.remove(move)
        ticker.lagSmoothing(500, 33)
      }
      return
    }
    let frame = 0
    const next = () => {
      move()
      frame = lenis.isScrolling === 'smooth' ? window.requestAnimationFrame(next) : 0
    }
    this.wake = () => {
      if (frame) return
      // The time it stood still is no part of the movement that begins.
      move()
      frame = window.requestAnimationFrame(next)
    }
    const stopListening = lenis.on('virtual-scroll', this.wake)
    this.stopClock = () => {
      stopListening()
      window.cancelAnimationFrame(frame)
      this.wake = () => {}
    }
  }
}

// Holds only what never changes. The provider is over every page, and a value that changes there while a part of the page
// is still coming from the server makes React draw that part again by itself, so for a moment it is there twice.
const ScrollRuntimeContext = createContext<ScrollRuntimeController | null>(null)

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)'
const watchReducedMotion = (changed: () => void) => {
  const media = window.matchMedia(REDUCED_MOTION)
  media.addEventListener('change', changed)
  return () => media.removeEventListener('change', changed)
}

type ScrollRuntimeProviderProps = {
  children: ReactNode
  defaultProfile?: ScrollExperienceProfile
}

export function ScrollRuntimeProvider({
  children,
  defaultProfile = 'standard',
}: ScrollRuntimeProviderProps) {
  const runtime = useMemo(() => new ScrollRuntimeController(defaultProfile), [defaultProfile])

  useEffect(() => {
    const media = window.matchMedia(REDUCED_MOTION)
    const root = document.documentElement
    let cleanupMode = () => {}

    const applyMode = () => {
      runtime.deactivate()
      cleanupMode()
      runtime.syncProfileAttribute()

      if (media.matches) {
        root.dataset.scrollRuntime = 'native-reduced'
        let frame = 0
        const onNativeScroll = () => {
          if (frame) return
          frame = window.requestAnimationFrame(() => {
            frame = 0
            runtime.emitNativeScroll()
          })
        }
        window.addEventListener('scroll', onNativeScroll, { passive: true })
        runtime.emitNativeScroll()
        cleanupMode = () => {
          if (frame) window.cancelAnimationFrame(frame)
          window.removeEventListener('scroll', onNativeScroll)
        }
        return
      }

      const lenis = new Lenis({
        lerp: scrollMotionTokens.engine.lerp,
        overscroll: false,
        smoothWheel: true,
        stopInertiaOnNavigate: true,
      })
      const onLenisScroll = (event: Lenis) => {
        runtime.emitScroll({
          direction: event.direction,
          progress: event.progress,
          scroll: event.scroll,
          velocity: event.velocity,
        })
      }

      // The page was laid out again under the reader and put back: a wheel turn still settling would undo it.
      const onPlaceKept = () => lenis.scrollTo(window.scrollY, { immediate: true, force: true })

      lenis.on('scroll', onLenisScroll)
      window.addEventListener(PLACE_KEPT_EVENT, onPlaceKept)
      root.dataset.scrollRuntime = 'smooth'
      runtime.activate(lenis)
      runtime.emitNativeScroll()

      cleanupMode = () => {
        lenis.off('scroll', onLenisScroll)
        window.removeEventListener(PLACE_KEPT_EVENT, onPlaceKept)
        lenis.destroy()
      }
    }

    applyMode()
    media.addEventListener('change', applyMode)

    return () => {
      media.removeEventListener('change', applyMode)
      runtime.deactivate()
      cleanupMode()
      delete root.dataset.scrollRuntime
      delete root.dataset.scrollProfile
    }
  }, [runtime])

  return <ScrollRuntimeContext.Provider value={runtime}>{children}</ScrollRuntimeContext.Provider>
}

export function ScrollExperience({
  children,
  profile,
}: {
  children: ReactNode
  profile: ScrollExperienceProfile
}) {
  const { runtime } = useScrollRuntime()

  useEffect(() => runtime.registerProfile(profile), [profile, runtime])

  return children
}

/** The page's scroll, and whether the reader asked for less motion: false in what the server draws, and right once it is live. */
export function useScrollRuntime() {
  const runtime = useContext(ScrollRuntimeContext)
  if (!runtime) throw new Error('useScrollRuntime must be used within ScrollRuntimeProvider')
  const reducedMotion = useSyncExternalStore(watchReducedMotion, () => window.matchMedia(REDUCED_MOTION).matches, () => false)
  return { reducedMotion, runtime }
}
