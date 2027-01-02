import { STAR } from '@/lib/assistant/star'
import { pageContent, mainBlock, targetOnPage } from './arrival'
import styles from './mark.module.css'

/** A block without a border of its own keeps this far from the outline, where there is room for it. */
const OPEN_BLOCK_GAP_PX = 14
/** What the outline leaves free: to what stands above the block, and to the sides of the page. */
const CLEAR_PX = 6
/** How far the star stands out of the corner of such a block, whose words start right under the outline. */
const BADGE_OUT_PX = 22
const LEAST_RADIUS_PX = 9

let unmark = () => {}

function drawMark(): HTMLElement {
  const mark = document.createElement('div')
  mark.className = styles.mark!
  mark.dataset.placeMark = ''
  mark.setAttribute('aria-hidden', 'true')
  const badge = mark.appendChild(document.createElement('span'))
  badge.className = styles.badge!
  const svg = badge.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'svg'))
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'path')).setAttribute('d', STAR)
  return mark
}

/**
 * Marks the main block of a destination's chapter, or nothing. The mark lies over the page's
 * content rather than on the block, so no card clips it and React may draw the block again; it
 * follows the block's size and place, waits for a block still on its way, and goes with the page.
 */
export function markPlace(chapter: string | null): void {
  unmark()
  const content = pageContent()
  if (!chapter || !content) return
  const path = window.location.pathname
  const mark = drawMark()

  const follow = () => {
    if (!content.isConnected || window.location.pathname !== path) return unmark()
    const section = targetOnPage(chapter)
    const block = section && mainBlock(section)
    mark.hidden = !block
    if (!mark.isConnected) content.append(mark)
    if (!block) return
    const box = block.getBoundingClientRect()
    const from = content.getBoundingClientRect()
    const { borderTopWidth, borderTopLeftRadius } = getComputedStyle(block)
    const open = parseFloat(borderTopWidth) === 0
    const upTo = (room: number) => (open ? Math.max(0, Math.min(OPEN_BLOCK_GAP_PX, room - CLEAR_PX)) : 0)
    const above = Math.max(-Infinity, ...[section.querySelector('h2'), block.previousElementSibling]
      .map((part) => part?.getBoundingClientRect().bottom ?? -Infinity).filter((bottom) => bottom <= box.top))
    const page = document.body.clientWidth
    const top = upTo(box.top - above)
    const side = upTo(Math.min(box.left, page - box.right))
    mark.toggleAttribute('data-open', open)
    mark.style.setProperty('--badge-out', `${Math.min(BADGE_OUT_PX, page - box.right - side - 2)}px`)
    Object.assign(mark.style, {
      top: `${box.top - from.top - top}px`,
      left: `${box.left - from.left - side}px`,
      width: `${box.width + 2 * side}px`,
      height: `${box.height + top + (open ? OPEN_BLOCK_GAP_PX : 0)}px`,
      borderRadius: `${Math.max(LEAST_RADIUS_PX, parseFloat(borderTopLeftRadius) || 0)}px`,
    })
  }

  const sizes = new ResizeObserver(follow)
  const drawn = new MutationObserver(follow)
  unmark = () => {
    sizes.disconnect()
    drawn.disconnect()
    mark.remove()
    unmark = () => {}
  }
  sizes.observe(content)
  drawn.observe(content, { childList: true, subtree: true })
  follow()
}
