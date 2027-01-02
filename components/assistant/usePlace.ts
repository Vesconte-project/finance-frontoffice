'use client'

import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import { endLateArrival, type JumpOutcome } from '@/components/arrival/arrival'
import { markPlace } from '@/components/arrival/mark'
import { usePageJump } from '@/components/arrival/usePageJump'
import { ROOM_FROM } from '@/components/page-room/room-from'
import { ASSISTANT_COPY as COPY } from '@/lib/assistant-copy'
import type { PagePlace } from './pages'
import { ARRIVED, MISSING, notOpened, placeName, type Place } from './place'

/** What a jump changes in the panel: the line above the field, the reader's words and what a screen reader hears. */
type Words = {
  field: RefObject<HTMLInputElement | null>
  setNote: (change: string | ((now: string) => string)) => void
  setQuery: (change: (now: string) => string) => void
  setStatus: (text: string) => void
}

export type Jump = { byAi: boolean; answering: boolean; text?: string; name?: string }

/** The place the reader or their AI went to last, while the reader is still there. */
export function usePlace({ pathname, marked, onArrive, words: { field, setNote, setQuery, setStatus } }: {
  pathname: string
  /** Whether the place is marked on the page. */
  marked: boolean
  /** The reader arrived where they asked to go, with nothing being written. */
  onArrive: () => void
  words: Words
}) {
  const { canGoBack, go, back } = usePageJump()
  const [place, setPlace] = useState<Place | null>(null)
  const jumps = useRef(0)
  /** The jump during which the reader sent a question: it leaves them in the field. */
  const quiet = useRef(0)

  /** What was said of a place that did not open, and the words put back, go once it did. */
  const takeBack = useCallback(({ destination, text }: Place) => {
    setNote((now) => (now === notOpened(destination) ? '' : now))
    setQuery((now) => (now === text ? '' : now))
  }, [setNote, setQuery])
  if (place) {
    if (pathname === place.path) {
      if (place.state === 'held' || place.state === 'late') setPlace({ ...place, state: 'there' })
      if (place.state === 'late') takeBack(place)
    } else if (place.state === 'there' || pathname !== place.from) {
      // The reader went elsewhere since the jump: the place no longer says where they are.
      setPlace(null)
    }
  }

  // The browser's own Back and Forward leave the place too.
  useEffect(() => {
    const leave = () => setPlace(null)
    window.addEventListener('popstate', leave)
    return () => window.removeEventListener('popstate', leave)
  }, [])

  const shown = marked && place?.state === 'there' && !place.missing ? place : null
  const chapter = shown?.destination.href.split('#')[1]
  const path = shown?.path
  useEffect(() => {
    if (!chapter) return
    markPlace(chapter)
    return () => markPlace(null)
  }, [chapter, path])

  /** Goes to a section, for the reader (who typed `text`) or for their AI, and says where they are. */
  const jump = useCallback(async (destination: PagePlace, { byAi, answering, text = '', name = destination.label }: Jump): Promise<JumpOutcome> => {
    const turn = ++jumps.current
    const from = window.location.pathname
    const [path = '', chapter = ''] = destination.href.split('#')
    const place: Place = { destination, name, from, path, state: 'opening', text, answering }
    setNote('')
    setPlace(place)
    const settle = (outcome: JumpOutcome, late: boolean): JumpOutcome => {
      if (turn !== jumps.current) return outcome
      const arrived = ARRIVED.has(outcome)
      if (late) takeBack(place)
      const missing = MISSING[outcome]
      if (arrived || outcome === 'not_on_this_page') setPlace({ ...place, state: 'there', missing })
      else if (from !== path && window.location.pathname === path) setPlace((now) => now && { ...now, state: 'there', missing })
      else if (!late) {
        setPlace((now) => (now && from !== path ? { ...now, state: outcome === 'cancelled' ? 'held' : 'late' } : null))
        if (!byAi && outcome !== 'cancelled') {
          setQuery((now) => now || text)
          setNote(notOpened(destination))
        }
      }
      if (!arrived) return outcome

      setStatus(COPY.moved.replace('{place}', placeName(destination)))
      // What the reader is writing keeps its field.
      const written = field.current?.value
      if (byAi || turn === quiet.current || (written && !(late && written === text))) return outcome
      onArrive()
      const heading = document.getElementById(`${chapter}-label`) ?? document.getElementById(chapter)
      if (!heading) return outcome
      heading.setAttribute('tabindex', '-1')
      // Where the block under it is marked, a ring as well would say the same twice.
      if (!missing) {
        heading.style.outline = 'none'
        heading.addEventListener('blur', () => heading.style.removeProperty('outline'), { once: true })
      }
      heading.focus({ preventScroll: true })
      return outcome
    }
    // The sheet stays open over the lower half of the page when the AI moves it.
    const show = byAi && !window.matchMedia(ROOM_FROM).matches ? 'block' : 'chapter'
    return settle(await go(destination, { onLate: (outcome) => settle(outcome, true), show }), false)
  }, [go, field, onArrive, setNote, setQuery, setStatus, takeBack])

  const goBack = useCallback(async () => {
    setPlace(null)
    setStatus('')
    const turn = ++jumps.current
    const outcome = await back()
    if (turn === jumps.current && ARRIVED.has(outcome)) setStatus(COPY.returned)
  }, [back, setStatus])

  /** The reader asks something: a place that is late is no longer awaited. */
  const stay = useCallback(() => {
    quiet.current = jumps.current
    endLateArrival()
    setPlace((now) => (now?.state === 'late' ? null : now))
  }, [])

  return { place, canGoBack: place !== null && canGoBack, jump, goBack, stay }
}
