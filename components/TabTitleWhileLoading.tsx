'use client'

import { useEffect } from 'react'
import { waitingTitle } from '@/lib/page-title'

/** The document's own <title>, wherever Next streamed it; an SVG's <title> is another element. */
function servedTitle(own: HTMLTitleElement): Element | undefined {
  return Array.from(document.getElementsByTagName('title')).find((el) => el !== own && el instanceof HTMLTitleElement)
}

/**
 * On a navigation Next removes the old page's title at once and writes the new one when its metadata
 * arrives. A company's waits for its name, and a document without a title makes the browser print the
 * address in the tab. This holds the place meanwhile and leaves as soon as the page's own title is there,
 * so a loaded page has one title: the page's.
 */
export default function TabTitleWhileLoading() {
  useEffect(() => {
    const own = document.createElement('title')
    // React adopts the document's first <title> when it hydrates one, unless it carries `itemprop`.
    own.setAttribute('itemprop', 'name')
    const settle = () => {
      const served = servedTitle(own)
      observer.disconnect()
      if (served) {
        own.remove()
        // Only the title's own parent: quiet until a navigation takes the title away.
        observer.observe(served.parentNode!, { childList: true })
        return
      }
      const text = waitingTitle(window.location.pathname)
      if (own.textContent !== text) own.textContent = text
      if (!own.isConnected) document.head.append(own)
      observer.observe(document.documentElement, { childList: true, subtree: true })
    }
    const observer = new MutationObserver(settle)
    settle()
    return () => {
      observer.disconnect()
      own.remove()
    }
  }, [])

  return null
}
