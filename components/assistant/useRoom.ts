'use client'

import { useCallback, useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react'
import { moveRoom } from '@/components/page-room/page-room'
import { ROOM_FROM } from '@/components/page-room/room-from'

const subscribe = (changed: () => void) => {
  const query = window.matchMedia(ROOM_FROM)
  query.addEventListener('change', changed)
  return () => query.removeEventListener('change', changed)
}

/**
 * The page's room for the open panel, from `ROOM_FROM` up. `move` opens or closes the panel with
 * `change`, in one movement with the page where there is room to make or take back; any other way
 * the panel or the window changes, the room follows at once.
 */
export function useRoom(open: boolean) {
  const wide = useSyncExternalStore(subscribe, () => window.matchMedia(ROOM_FROM).matches, () => false)
  const taken = useRef(false)

  const move = useCallback((opens: boolean, change: () => void, animate = true) => {
    const needed = opens && window.matchMedia(ROOM_FROM).matches
    if (needed === taken.current) return change()
    taken.current = needed
    void moveRoom(needed, change, { animate })
  }, [])

  useLayoutEffect(() => move(open, () => {}, false), [move, open, wide])
  useEffect(() => () => move(false, () => {}, false), [move])
  return { wide, move }
}
