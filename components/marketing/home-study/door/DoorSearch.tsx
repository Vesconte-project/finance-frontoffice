'use client'

import { useEffect, useRef, type FocusEvent, type KeyboardEvent } from 'react'
import HeaderSearch from '@/components/HeaderSearch'
import TapToActivateField from '@/components/search/TapToActivateField'
import styles from './DoorSearch.module.css'

const MATCH = 'door-match'

const draw = (focused: boolean) => window.dispatchEvent(new CustomEvent('meridian:search-focus', { detail: { focused } }))

/** Where each word typed so far starts a word of a result's name or code. */
function matches(root: HTMLElement, query: string): Range[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  const ranges: Range[] = []
  for (const element of root.querySelectorAll('.ticker-search__name, .ticker-search__mark-code')) {
    const node = element.firstChild
    if (!(node instanceof Text)) continue
    const text = node.data.toLowerCase()
    for (const word of words) {
      for (let at = text.indexOf(word); at >= 0; at = text.indexOf(word, at + 1)) {
        if (at > 0 && /[\p{L}\p{N}]/u.test(text[at - 1])) continue
        const range = new Range()
        range.setStart(node, at)
        range.setEnd(node, at + word.length)
        ranges.push(range)
        break
      }
    }
  }
  return ranges
}

/**
 * The site's own search, set as the page's headline: the invitation stands on
 * the line at headline size, the letters typed take its place, and the results
 * open as a ruled list beneath.
 *
 * The search itself is untouched. This follows what it holds (its value, whether
 * its list is open) and only draws it.
 */
export default function DoorSearch({ invitation, note }: { invitation: string; note: string }) {
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const root = rootRef.current
    const input = root?.querySelector('input')
    if (!root || !input) return
    // Company names are typed as written; the field's capitals suit codes at body size.
    input.setAttribute('autocapitalize', 'words')

    // How far down the field stands, so that on a phone it can rise clear of the keyboard.
    const place = () => root.style.setProperty('--door-top', `${root.offsetTop - window.scrollY}px`)
    window.addEventListener('resize', place)

    const follow = () => {
      place()
      // Names of the network fade before the list's edge can cut them.
      for (const list of root.querySelectorAll('.ticker-search__scroll ul')) list.setAttribute('data-field-obstacle', '')
      if (typeof Highlight === 'undefined') return
      const found = input.value ? matches(root, input.value) : []
      if (found.length) CSS.highlights.set(MATCH, new Highlight(...found))
      else CSS.highlights.delete(MATCH)
    }
    const observer = new MutationObserver(follow)
    observer.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['value', 'data-open'] })
    follow()

    // The list measured its room before the field rose: let it measure again.
    const measure = (event: TransitionEvent) => {
      if (event.target === root && event.propertyName === 'transform') window.visualViewport?.dispatchEvent(new Event('resize'))
    }
    root.addEventListener('transitionend', measure)

    // A letter typed anywhere on the page is typed into the search.
    const type = (event: globalThis.KeyboardEvent) => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || !/^[\p{L}\p{N}]$/u.test(event.key)) return
      if (document.activeElement !== document.body || document.querySelector('dialog[open]')) return
      root.querySelector<HTMLElement>('[data-field-active]')?.click()
    }
    window.addEventListener('keydown', type)

    return () => {
      observer.disconnect()
      window.removeEventListener('resize', place)
      root.removeEventListener('transitionend', measure)
      window.removeEventListener('keydown', type)
      if (typeof Highlight !== 'undefined') CSS.highlights.delete(MATCH)
    }
  }, [])

  function clear() {
    const input = rootRef.current?.querySelector('input')
    if (!input) return
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, '')
    input.dispatchEvent(new Event('input', { bubbles: true }))
    rootRef.current?.querySelector<HTMLElement>('[data-field-active="false"]')?.click()
    input.focus({ preventScroll: true })
  }

  return (
    <div
      ref={rootRef}
      data-dock-search
      className={styles.search}
      onFocus={() => draw(true)}
      onBlur={(event: FocusEvent<HTMLDivElement>) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) draw(false)
      }}
      // Escape closes the list and gives the screen back; the next key opens it again.
      onKeyDown={(event: KeyboardEvent<HTMLDivElement>) => {
        if (event.target instanceof HTMLInputElement) draw(event.key !== 'Escape')
      }}
    >
      {/* Not in the stylesheet: the build's CSS parser does not know this selector yet. */}
      <style href="door-match" precedence="default">{`::highlight(${MATCH}) { color: var(--accent); }`}</style>
      <TapToActivateField className={styles.field}>
        <HeaderSearch className="w-full" maxSuggestions={6} placeholder={invitation} />
      </TapToActivateField>
      <h1 className={styles.words} data-field-obstacle>
        {invitation}
        <span className={styles.caret} aria-hidden="true" />
      </h1>
      <span className={styles.note} data-field-obstacle>{note}</span>
      <button type="button" className={styles.clear} aria-label="Clear search" onMouseDown={(event) => event.preventDefault()} onClick={clear}>Clear</button>
    </div>
  )
}
