import './page-room.css'
import { keepPlace } from './keep-place'
import { namePieces } from './pieces'
import { ROOM_FROM } from './room-from'

/** Ends the movement on screen. */
let settle: (() => void) | null = null
/** The change of a movement that has been asked for and not made yet. */
let waiting: (() => void) | null = null

/** While the pictures move, a press lands on none of the page: it ends the movement and goes on to what is under it. */
function passOn(event: MouseEvent) {
  if (event.target !== document.documentElement || !settle) return
  event.stopImmediatePropagation()
  settle()
  const under = document.elementFromPoint(event.clientX, event.clientY)
  if (under instanceof HTMLElement) under.click()
  else under?.parentElement?.closest<HTMLElement>('a, button')?.click()
}

/**
 * Makes or takes back the room at the right of the page, in one movement with `change`, which must
 * update the document before it returns (flushSync). Resolves when the movement is over; a new call
 * ends the one before. Below `ROOM_FROM`, with reduced motion, in a hidden tab, with
 * `animate: false` and where the browser has no view transitions, it changes at once.
 */
export async function moveRoom(open: boolean, change: () => void, { animate = true }: { animate?: boolean } = {}): Promise<void> {
  const root = document.documentElement
  let names: ReturnType<typeof namePieces> | null = null
  const update = () => {
    if (waiting !== update) return
    waiting = null
    const keep = keepPlace()
    root.toggleAttribute('data-page-room', open)
    change()
    // What follows the window's size (the header's search, the network behind the name) follows the page's.
    window.dispatchEvent(new Event('resize'))
    keep()
    names?.changed(open)
  }
  // Changes are made in the order they were asked for.
  waiting?.()
  waiting = update
  settle?.()

  const moves = animate && !document.hidden && 'startViewTransition' in document
    && window.matchMedia(ROOM_FROM).matches && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (!moves) return update()

  root.toggleAttribute('data-page-room-moving', true)
  names = namePieces()
  const transition = document.startViewTransition(update)
  const over = () => {
    if (settle !== over) return
    settle = null
    names?.forget()
    names = null
    root.toggleAttribute('data-page-room-moving', false)
    window.removeEventListener('click', passOn, true)
    transition.skipTransition()
  }
  settle = over
  window.addEventListener('click', passOn, true)
  // A movement the browser gives up on still makes its change.
  transition.ready.catch(() => {})
  try {
    await transition.finished
  } finally {
    over()
  }
}
