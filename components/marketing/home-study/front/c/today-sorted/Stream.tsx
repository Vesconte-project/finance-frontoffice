'use client'

import { useEffect, useRef, useState } from 'react'
import { useScrollRuntime } from '@/components/motion/ScrollRuntime'
import { ANSWERS } from './answers'
import type { moving } from './move'
import { atOnce, inPieces } from './pieces'
import styles from './TodaySorted.module.css'
import type { Ink, Size } from './ways'

/** The code comes and the sand is laid when the section is this near. */
const NEAR = '1200px 0px'
/** The streams set out when the first row has come up so far into the view, or when the reader stops where it is only just seen. */
const [UP, PAUSE] = ['1000000px 0px -30% 0px', 900]
/** Nobody waits longer than this for an answer because the sand is not ready. */
const PATIENCE = 1500
/** Nor longer than this for all of them, once the sand is on its way: a slow device shows them before it. */
const LIMIT = 5000

/** Milliseconds between two pictures, at the least: where sand hurries, and at rest, where it is so slow that some 30 to 40 a second glide as well. */
const [FAST, REST] = [15, 24]
/** A device cannot bear it if half of so many pictures hold up the page for longer than this. */
const [LOOKS, HEAVY] = [12, 45]
/** A lost graphics card has so long to come back, and must not go again within this. */
const [BACK, AGAIN] = [1500, 30000]

const near = (field: HTMLElement, then: () => void) => {
  const seen = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { seen.disconnect(); then() } }, { rootMargin: NEAR })
  seen.observe(field)
  return () => seen.disconnect()
}

/** What the drawing reads from the page: where everything stands, and the colours. */
const box = (field: HTMLElement, name: string) => field.querySelector<HTMLElement>(`[data-box='${name}']`)!
function measure(field: HTMLElement): Size {
  const [row, from, style] = [box(field, 'row'), box(field, 'from'), getComputedStyle(field)]
  return {
    width: field.clientWidth, edge: row.offsetLeft + row.offsetWidth, row: row.offsetHeight,
    middles: ANSWERS[0].map((_, at) => row.offsetTop + (at + 0.5) * row.offsetHeight),
    from: from.offsetHeight ? [from.offsetTop, from.offsetTop + from.offsetHeight] : null,
    many: Number(style.getPropertyValue('--grains')), grain: Number(style.getPropertyValue('--grain')),
  }
}
function inks(field: HTMLElement): Ink {
  const style = getComputedStyle(field)
  const colour = (name: string) => style.getPropertyValue(name).trim()
  return { bg: colour('--bg'), won: colour('--won'), lost: colour('--lost') }
}
const dots = () => Math.min(2, window.devicePixelRatio)
function fit(sheet: HTMLCanvasElement, field: HTMLElement, sharp = dots()) {
  const [width, height] = [Math.round(field.clientWidth * sharp), Math.round(field.clientHeight * sharp)]
  if (sheet.width !== width || sheet.height !== height) { sheet.width = width; sheet.height = height }
}
/** Tells when the colours are others: the theme, or paper. The smooth scroll changes the class of the page too, at every start and stop, and that is nothing to draw for. */
function recoloured(field: HTMLElement, then: (ink: Ink) => void) {
  let last = inks(field)
  const look = () => {
    const ink = inks(field)
    if (ink.bg === last.bg && ink.won === last.won && ink.lost === last.lost) return
    last = ink
    then(ink)
  }
  const root = new MutationObserver(look)
  root.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme'] })
  const asked = ['(prefers-color-scheme: dark)', 'print'].map((query) => window.matchMedia(query))
  for (const one of asked) one.addEventListener('change', look)
  return () => { root.disconnect(); for (const one of asked) one.removeEventListener('change', look) }
}

/**
 * The past as sand: much of it comes to a company the model is sure of, little to the others, each stream into its own row
 * of the window. It runs on and on, drawn by the graphics card; without one, or where no motion is wanted, and on paper, it
 * is one still picture for each day.
 */
export default function Stream({ day, chosen, onAwait }: { day: number; chosen: number; onAwait: (rows: readonly number[] | null) => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const { reducedMotion } = useScrollRuntime()
  const [broken, setBroken] = useState(false)
  const now = useRef({ day, chosen })
  const again = useRef<(() => void) | null>(null)

  useEffect(() => { now.current = { day, chosen }; again.current?.() }, [day, chosen])

  // The still picture.
  useEffect(() => {
    const field = ref.current
    if (!field || !(broken || reducedMotion || window.matchMedia('(prefers-reduced-motion: reduce)').matches)) return
    const sheet = document.createElement('canvas')
    // Painted out of sight, piece by piece, and shown when it is whole.
    const spare = document.createElement('canvas')
    const [pen, hand] = [sheet, spare].map((one) => one.getContext('2d', { alpha: false }))
    if (!pen || !hand) return
    let gone = false
    let work = new AbortController()
    let stop = () => {}
    const leave = near(field, () => void import('./still').then(({ still }) => {
      if (gone) return
      type Laid = ReturnType<typeof still> extends Generator<void, infer Done> ? Done : never
      let laid: { day: number; sand: Laid } | null = null
      const paint = async () => {
        // Whoever presses again does not wait for what was asked before.
        work.abort()
        work = new AbortController()
        const { signal } = work
        const { day, chosen } = now.current
        if (laid?.day !== day) laid = { day, sand: await inPieces(still(ANSWERS[day], measure(field)), signal) }
        fit(spare, field)
        await inPieces(laid.sand.draw(hand, inks(field), dots(), chosen), signal)
        fit(sheet, field)
        pen.drawImage(spare, 0, 0)
        if (!sheet.isConnected) field.prepend(sheet)
      }
      again.current = () => void paint()
      const size = new ResizeObserver(() => { laid = null; void paint() })
      size.observe(field)
      const colours = recoloured(field, () => void paint())
      stop = () => { again.current = null; size.disconnect(); colours() }
    }))
    return () => { gone = true; work.abort(); leave(); stop(); sheet.remove() }
  }, [broken, reducedMotion])

  // On paper. The browser waits for nothing when it prints, so the code of the still picture is there as soon as the section is near.
  useEffect(() => {
    const field = ref.current
    if (!field) return
    let code: typeof import('./still') | null = null
    const leave = near(field, () => void import('./still').then((all) => { code = all }))
    let sheet: HTMLCanvasElement | null = null
    const paint = () => {
      const pen = sheet?.getContext('2d', { alpha: false })
      if (!sheet || !pen || !code) return
      fit(sheet, field, 2)
      atOnce(atOnce(code.still(ANSWERS[now.current.day], measure(field))).draw(pen, inks(field), 2, -1))
    }
    const print = () => {
      onAwait(null)
      if (!code || sheet) return
      sheet = document.createElement('canvas')
      sheet.style.animation = 'none'
      field.append(sheet)
      paint()
    }
    const done = () => { sheet?.remove(); sheet = null }
    // Paper has another width, and may have other colours.
    const paper = window.matchMedia('print')
    paper.addEventListener('change', paint)
    window.addEventListener('beforeprint', print)
    window.addEventListener('afterprint', done)
    return () => { leave(); done(); paper.removeEventListener('change', paint); window.removeEventListener('beforeprint', print); window.removeEventListener('afterprint', done) }
  }, [onAwait])

  // The moving one.
  useEffect(() => {
    const field = ref.current
    if (!field || broken || reducedMotion || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const first = box(field, 'row')
    const work = new AbortController()
    const { signal } = work
    const sheet = document.createElement('canvas')
    let gl: WebGL2RenderingContext | null = null
    let program: Promise<WebGLProgram | null> | null = null
    let code: typeof import('./move') | null = null
    let sand: ReturnType<typeof moving> | null = null
    let laying = new AbortController()
    /** The sand is being laid; what there is has the old size and stands still, so that this is soon done. */
    let busy = false
    let shown = { day: -1, chosen: -1 }
    let ink = inks(field)
    // `wait`: the streams have not been asked for; `ask`: they have, but the sand is not laid; `come`: on their way; `rest`.
    let phase: 'wait' | 'ask' | 'come' | 'rest' = 'wait'
    let lights: number[] = []
    let [frame, last, visible, pause, patience, sized] = [0, 0, false, 0, 0, 0]
    /** For a device that cannot bear it: `light`, one dot for each pixel and only every second frame; then the sand comes to a stop and is `held`, a still picture too. */
    let [light, held, pace] = [false, false, 1]
    /** How often in a row it was too much for it even so, and whether it had its second trial: something else may have held up the page. */
    let [tired, tried] = [0, false]
    /** When the last picture was drawn, how long each of the last ones held up the page, and until when all frames are wanted. */
    let [drawn, soon] = [0, 0]
    let took: number[] = []
    /** Whether the graphics card has lost all, when it came back last, and how long it is waited for. */
    let [lost, back, waits] = [false, -Infinity, 0]

    const quit = () => { onAwait(null); setBroken(true) }
    const sharp = () => (light && !held ? 1 : dots())
    const draw = (passed: number) => {
      if (!sand || lost) return
      const { day, chosen } = now.current
      if (day !== shown.day) { if (held) sand.finish(day); else sand.turn(day) }
      if (chosen !== shown.chosen) sand.choose(chosen, held)
      shown = now.current
      fit(sheet, field, sharp())
      sand.draw(passed, ink, sharp())
      if (phase === 'come' && lights.some((at) => at <= sand!.time)) {
        const before = lights.length
        lights = lights.map((at) => (at <= sand!.time ? Infinity : at))
        const left = [...lights.keys()].filter((of) => lights[of] !== Infinity)
        if (!left.length) phase = 'rest'
        if (before && !answered) onAwait(left.length ? left : null)
      }
    }
    /** What counts is how long the page has to wait after a picture for its next frame. */
    const watch = (wait: number) => {
      if (phase !== 'come' && phase !== 'rest') return
      took.push(wait)
      if (took.length < LOOKS) return
      const half = took.sort((a, b) => a - b)[LOOKS / 2]
      took = []
      if (half <= HEAVY) tired = 0
      else if (!light) light = true
      // Far too much counts at once, a little too much only when it goes on.
      else if ((tired += half > 3 * HEAVY ? 2 : 1) > 1) pace = Math.min(pace, 0.99)
    }
    const step = (at: number) => {
      frame = window.requestAnimationFrame(step)
      const wait = drawn ? at - drawn : 0
      drawn = 0
      if (wait) watch(wait)
      if (wait && light) return
      if (last && at - last < (sand!.calm && at > soon ? REST : FAST)) return
      // After a stop it goes on from where it was.
      const passed = last ? Math.min(0.1, (at - last) / 1000) : 0
      last = drawn = at
      if (pace < 1 && phase === 'rest' && sand!.calm) pace = Math.max(0, pace - passed)
      held = pace === 0
      if (held) sand!.choose(now.current.chosen, true)
      draw(passed * pace)
      run()
    }
    const retry = () => {
      if (!light || tried) return
      tried = true
      ;[light, held, pace, tired, took] = [false, false, 1, 0, []]
    }
    const run = () => {
      const should = visible && !document.hidden && !busy && !lost && !held && sand !== null
      if (should && !frame) { last = drawn = 0; took = []; frame = window.requestAnimationFrame(step) }
      if (!should && frame) { window.cancelAnimationFrame(frame); frame = 0 }
    }

    let answered = false
    const answer = () => { window.clearTimeout(patience); if (!answered) { answered = true; onAwait(null) } }
    const arrive = () => {
      window.clearTimeout(pause)
      if (phase !== 'wait' && phase !== 'ask') return
      if (!sand) { if (phase === 'wait') patience = window.setTimeout(answer, PATIENCE); phase = 'ask'; return }
      window.clearTimeout(patience)
      phase = 'come'
      lights = sand.arrive()
      if (!answered) patience = window.setTimeout(answer, LIMIT)
    }
    // Another day is asked for: its words are there at once.
    const { day: opened } = now.current
    again.current = () => {
      soon = performance.now() + 400
      if (now.current.day !== opened) answer()
      if (held) draw(0)
      else if (now.current.day !== shown.day) pace = 1
    }
    /** All at once: for paper, for the keyboard, and for who has jumped past it. */
    const finish = () => {
      answer()
      window.clearTimeout(pause)
      if (phase === 'wait' || phase === 'ask') { phase = 'rest'; sand?.finish() }
    }

    /** The graphics card can lose all it holds, on a phone that has slept above all. It gets one chance to begin again; else there is the still picture. */
    const mourn = () => {
      window.clearTimeout(waits)
      if (lost && !document.hidden) waits = window.setTimeout(quit, BACK)
    }
    const lose = (event: Event) => {
      event.preventDefault()
      if (!sand || performance.now() - back < AGAIN) return quit()
      lost = true
      sheet.style.visibility = 'hidden'
      run()
      mourn()
    }
    const regain = async () => {
      window.clearTimeout(waits)
      program = code!.compiled(gl!, signal)
      const next = await program
      if (signal.aborted) return
      if (!next) return quit()
      sand!.load(next)
      lost = false
      back = performance.now()
      sheet.style.visibility = ''
      draw(0)
      run()
    }

    const lay = async () => {
      laying.abort()
      laying = new AbortController()
      const mine = laying.signal
      busy = true
      run()
      code ??= await import('./move')
      const { compiled, laid, moving } = code
      if (signal.aborted || mine.aborted) return
      if (!gl) {
        gl = sheet.getContext('webgl2', { alpha: false, antialias: false, depth: false })
        if (!gl) return quit()
        sheet.addEventListener('webglcontextlost', lose, { signal })
        sheet.addEventListener('webglcontextrestored', () => void regain().catch(() => { if (!signal.aborted) quit() }), { signal })
      }
      program ??= compiled(gl, signal)
      const size = measure(field)
      const { day } = now.current
      const next = await laid(ANSWERS, day, size, mine)
      const drawn = await program
      if (signal.aborted || mine.aborted) return
      if (!drawn) return quit()
      sand?.release()
      sand = moving(gl, drawn, next, { unit: size.row, high: size.from?.[0] ?? 0, grain: size.grain, day, gate: phase === 'wait' || phase === 'ask' })
      if (phase === 'come') { phase = 'rest'; answer() }
      shown = { day, chosen: -1 }
      if (!sheet.isConnected) field.prepend(sheet)
      if (phase === 'ask') arrive()
      draw(0)
      busy = false
      run()
    }
    const start = () => lay().catch(() => { if (!signal.aborted) quit() })
    const leave = near(field, () => {
      let was = ''
      const size = new ResizeObserver(() => {
        const next = `${field.clientWidth} ${field.clientHeight}`
        if (next === was) return
        window.clearTimeout(sized)
        if (was) sized = window.setTimeout(start, 200)
        else void start()
        was = next
      })
      size.observe(field)
      signal.addEventListener('abort', () => size.disconnect())
    })

    const views = [
      new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) retry(); run() }),
      new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return
        if (entry.boundingClientRect.top < -field.clientHeight / 2) finish()
        else arrive()
      }, { rootMargin: UP }),
      new IntersectionObserver(([entry]) => {
        window.clearTimeout(pause)
        if (entry.isIntersecting) pause = window.setTimeout(arrive, PAUSE)
      }),
    ]
    // What stands in the view when the page is opened has its answers from the first; else they come with the sand.
    if (first.getBoundingClientRect().top > window.innerHeight) onAwait(ANSWERS[0].map((_, at) => at))
    else answered = true
    for (const [at, view] of views.entries()) view.observe(at ? first : field)
    const section = field.closest('section')
    section?.addEventListener('focusin', (event) => { if ((event.target as Element).matches(':focus-visible')) finish() }, { signal })
    window.addEventListener('beforeprint', finish, { signal })
    document.addEventListener('visibilitychange', () => { mourn(); run() }, { signal })
    const colours = recoloured(field, (next) => { ink = next; draw(0) })
    return () => {
      again.current = null
      // Whatever takes over has no sand on its way to the answers.
      onAwait(null)
      work.abort()
      laying.abort()
      leave()
      colours()
      for (const view of views) view.disconnect()
      for (const timer of [pause, patience, sized, waits]) window.clearTimeout(timer)
      window.cancelAnimationFrame(frame)
      sand?.release()
      gl?.getExtension('WEBGL_lose_context')?.loseContext()
      sheet.remove()
    }
  }, [broken, reducedMotion, onAwait])

  return (
    <div ref={ref} className={styles.stream} role="img" aria-label="Past examples run like sand into the rows: much to the companies that are in, little to those that are out">
      {['row', 'from'].map((name) => <i key={name} data-box={name} className={styles.box} aria-hidden="true" />)}
    </div>
  )
}
