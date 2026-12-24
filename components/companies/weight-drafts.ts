import type { FigureKey } from '@/lib/companies/contract'

/** A number is read when the typing rests this long. */
const REST_MS = 700
/** After a press its click comes first: what it does and the number are one change. */
const AFTER_PRESS_MS = 400

type Texts = Partial<Record<FigureKey, string>>

/**
 * What the reader typed in the weight boxes and the page has not read yet. It is read when the
 * typing rests, on Enter or on leaving the box, and never between a press and its release:
 * nothing is redrawn under a finger.
 */
export function createWeightDrafts(onRest: () => void) {
  let texts: Texts = {}
  let pressing = false
  let rest = 0
  let press = 0

  const read = () => {
    window.clearTimeout(rest)
    if (!pressing && Object.keys(texts).length > 0) onRest()
  }
  const down = () => {
    pressing = true
    window.clearTimeout(press)
  }
  const over = () => {
    pressing = false
    window.clearTimeout(press)
    read()
  }
  const up = () => {
    press = window.setTimeout(over, AFTER_PRESS_MS)
  }

  return {
    type(key: FigureKey, text: string) {
      texts[key] = text
      window.clearTimeout(rest)
      if (text.trim()) rest = window.setTimeout(read, REST_MS)
    },
    read,
    /** The same, for a page about to be left: nothing is taken, because the reader may come back to it. */
    pending: (): Texts => texts,
    /** Everything typed since the last change, for the change about to be made. */
    take(): Texts {
      pressing = false
      window.clearTimeout(rest)
      window.clearTimeout(press)
      const taken = texts
      texts = {}
      return taken
    },
    listen(): () => void {
      document.addEventListener('pointerdown', down, true)
      document.addEventListener('pointerup', up, true)
      document.addEventListener('pointercancel', over, true)
      return () => {
        document.removeEventListener('pointerdown', down, true)
        document.removeEventListener('pointerup', up, true)
        document.removeEventListener('pointercancel', over, true)
        window.clearTimeout(rest)
        window.clearTimeout(press)
      }
    },
  }
}
