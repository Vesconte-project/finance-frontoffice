'use client'

import { ChevronRight } from 'lucide-react'
import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react'
import HashTarget from '@/components/model-lab/results/HashTarget'
import { finalLine } from '@/lib/model-lab/question/final-words'
import { moreParts, PARTS, PART_TEXT, PART_WORDS, partHint, LAB, type PartId } from '@/lib/model-lab/question/words'
import type { PartsProps } from '@/lib/model-lab/question/types'
import EveryCase from './EveryCase'
import { Assumed, ComparedWith, LuckCounted, NotLookedAt, Periods } from './PartBodies'
import QuestionAsked from './QuestionAsked'
import TechnicalNumbers from './TechnicalNumbers'
import styles from './parts.module.css'

const MOVED = 'vesconte:lab-part'
const isPart = (id: string): id is PartId => (PARTS as readonly string[]).includes(id)
/** `#part-luck`; a link to a final test that has ended says `#final-test`. */
const partOf = (hash: string): PartId | null => {
  const id = hash.replace(/^#(?:part-)?/, '')
  return isPart(id) ? id : null
}
const subscribe = (tell: () => void) => {
  window.addEventListener('hashchange', tell)
  window.addEventListener(MOVED, tell)
  return () => {
    window.removeEventListener('hashchange', tell)
    window.removeEventListener(MOVED, tell)
  }
}
/** The open part is in the address, so a link opens the same thing for another person. */
function openPart(id: PartId | null) {
  history.replaceState(history.state, '', `${location.pathname}${location.search}${id ? `#part-${id}` : ''}`)
  window.dispatchEvent(new Event(MOVED))
}
const buttonOf = (id: PartId) => document.querySelector<HTMLElement>(`#part-${id} button`)
function goTo(element: HTMLElement | null) {
  if (!element) return
  element.focus({ preventScroll: true, focusVisible: true } as FocusOptions)
  const { top, bottom } = element.getBoundingClientRect()
  if (top < 96 || bottom > window.innerHeight * 0.6) window.scrollTo({ top: Math.max(0, window.scrollY + top - 96), behavior: 'instant' })
}

/** "Behind this answer": the nine parts, one open at a time under its row. */
export default function Parts({ answer, finalTest, triesTable }: PartsProps) {
  const open = useSyncExternalStore(subscribe, () => partOf(location.hash), () => null)
  const [all, setAll] = useState(false)
  // The control of the page that opened a part: the way back leads to it.
  const [cameFrom, setCameFrom] = useState<PartId | null>(null)
  const fromRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    const press = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      const link = (event.target as Element | null)?.closest<HTMLAnchorElement>('a[href^="#part-"]')
      const id = link ? partOf(link.hash) : null
      if (!link || !id) return
      event.preventDefault()
      fromRef.current = link
      setCameFrom(id)
      openPart(id)
      requestAnimationFrame(() => goTo(buttonOf(id)))
    }
    document.addEventListener('click', press)
    return () => document.removeEventListener('click', press)
  }, [])

  const bodies: Readonly<Record<PartId, () => ReactNode>> = {
    'compared-with': () => <ComparedWith answer={answer} />, 'final-test': () => finalTest, periods: () => <Periods answer={answer} />, luck: () => <LuckCounted answer={answer} triesTable={triesTable} />,
    cases: () => <EveryCase answer={answer} />, assumed: () => <Assumed answer={answer} />, 'not-looked-at': () => <NotLookedAt answer={answer} />, technical: () => <TechnicalNumbers answer={answer} />, question: () => <QuestionAsked answer={answer} />,
  }
  const hidden = PARTS.filter((id) => id !== 'final-test' && id !== open).length
  return (
    <section aria-labelledby="behind-this-answer" data-parts="">
      <div className={styles.top}><h2 id="behind-this-answer">{LAB.behind}</h2><span className={styles.cap}>{PART_TEXT.count}</span></div>
      <div className={styles.parts}>
        {PARTS.map((id, i) => {
          const isOpen = open === id
          const first = id === 'final-test' ? styles.first : ''
          const folded = !all && !isOpen && id !== 'final-test' ? styles.folded : ''
          const place = { '--at': i * 2, '--under': (Math.floor(i / 3) * 3 + 2) * 2 + 1, '--phone': i } as CSSProperties
          return [
            <h3 key={id} id={`part-${id}`} className={`${first} ${folded}`} style={place}>
              <button type="button" className={styles.part} aria-expanded={isOpen} aria-controls={isOpen ? `body-${id}` : undefined} onClick={() => { setCameFrom(null); openPart(isOpen ? null : id) }}>
                <span className={styles.name}>{PART_WORDS[id]}</span>
                <span className={styles.hint} data-hint="">{(id === 'final-test' && answer.final_test && finalLine(answer.final_test, answer.type)) || partHint(id, answer)}</span>
                <ChevronRight aria-hidden="true" size={14} />
              </button>
            </h3>,
            isOpen ? (
              <div key={`${id}-body`} id={`body-${id}`} role="region" aria-labelledby={`part-${id}`} className={`${styles.body} ${first}`} style={place} data-part={id}>
                {cameFrom === id ? <p className={styles.back}><button type="button" className={styles.quiet} data-back="" onClick={() => { setCameFrom(null); goTo(fromRef.current) }}>{PART_TEXT.back}</button></p> : null}
                {bodies[id]()}
              </div>
            ) : null,
          ]
        })}
        <button type="button" className={`${styles.part} ${styles.more}`} aria-expanded={all} onClick={() => setAll(!all)}>
          <span className={styles.name}>{all ? PART_TEXT.fewer : moreParts(hidden)}</span>
          {all ? null : <span className={styles.hint}>{PART_TEXT.moreHint}</span>}
          <ChevronRight aria-hidden="true" size={14} />
        </button>
      </div>
      {/* An address that names a part brings it into view, also when it comes from another page. */}
      <HashTarget />
    </section>
  )
}
