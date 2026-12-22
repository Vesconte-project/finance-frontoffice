import type { Report } from './sample-week'

/** One company, or the smallest of a day taken together. */
export type Box = { reports: readonly Report[]; x: number; y: number; width: number; height: number }
export type Words = { lines: readonly string[]; code: boolean; value: boolean }

/** A box smaller than this cannot be read or touched. */
const LEAST = { width: 42, height: 26 }
const LINE = 17
/** How wide a name runs at 13px, letter by letter: a W takes three times an l. */
const wide = (text: string) => [...text].reduce((sum, letter) => sum + (letter === 'W' ? 12.2 : 'mM&'.includes(letter) ? 11.5 : letter === 'w' ? 10.4 : 'iljft '.includes(letter) ? 4.3 : letter === 'r' ? 4.9 : /[A-Z]/.test(letter) ? 8.7 : 7.4), 0)

/** What a box can say: its name on one line or two, else its ticker, and its value under them. Never a cut name. */
export function wordsIn(box: Box): Words {
  if (box.reports.length > 1) return { lines: [`+${box.reports.length}`], code: true, value: false }
  const { name, ticker } = box.reports[0]
  const room = box.width - 16, rows = Math.floor((box.height - 8) / LINE)
  const words = name.split(' '), last = words.pop()!, first = words.join(' ')
  const lines = wide(name) <= room ? [name] : rows >= 2 && first && Math.max(wide(first), wide(last)) <= room ? [first, last] : null
  return lines ? { lines, code: false, value: rows > lines.length && box.width >= 56 } : { lines: [ticker], code: true, value: rows > 1 && box.width >= 56 }
}

type Item = readonly Report[]
const sizeOf = (items: readonly Item[]) => items.reduce((sum, item) => sum + item.reduce((part, report) => part + report.size, 0), 0)

/** Good to read: a whole name before a ticker, and nothing long and thin. */
function worthOf(box: Box): number {
  if (box.width < LEAST.width || box.height < LEAST.height) return -100
  const words = wordsIn(box)
  return (words.code && box.reports.length === 1 ? 1 : words.lines.length > 1 ? 2.7 : 3) + (words.value ? 0.3 : 0) - 0.4 * Math.abs(Math.log(box.width / box.height / 1.3))
}

type Cut = { boxes: Box[]; worth: number }

/** Every way of cutting a rectangle straight across, largest first; the one whose boxes read best. */
function cut(items: readonly Item[], x: number, y: number, width: number, height: number): Cut {
  if (items.length === 1) {
    const box = { reports: items[0], x, y, width, height }
    return { boxes: [box], worth: worthOf(box) }
  }
  const total = sizeOf(items)
  let best: Cut | null = null
  for (let count = 1; count < items.length; count += 1) {
    const one = items.slice(0, count), other = items.slice(count), share = sizeOf(one) / total
    for (const [a, b] of [
      [cut(one, x, y, width * share, height), cut(other, x + width * share, y, width * (1 - share), height)],
      [cut(one, x, y, width, height * share), cut(other, x, y + height * share, width, height * (1 - share))],
    ]) {
      if (!best || a.worth + b.worth > best.worth) best = { boxes: [...a.boxes, ...b.boxes], worth: a.worth + b.worth }
    }
  }
  return best!
}

const kept = new Map<string, Box[]>()

/** A day divided among the companies that report on it: every area is a market value. What is too small to name is taken together. */
export function boxesOf(key: string, reports: readonly Report[], width: number, height: number): Box[] {
  if (!reports.length || width < 1 || height < 1) return []
  const name = `${key} ${Math.round(width)} ${Math.round(height)}`
  const known = kept.get(name)
  if (known) return known
  let boxes: Box[] = []
  for (let together = 0; together <= reports.length; together = together ? together + 1 : 2) {
    const alone = reports.length - together
    const items: Item[] = [...reports.slice(0, alone).map((report) => [report]), ...(together ? [reports.slice(alone)] : [])]
    const found = cut(items, 0, 0, width, height)
    boxes = found.boxes
    if (boxes.every((box) => box.width >= LEAST.width && box.height >= LEAST.height)) break
  }
  if (kept.size > 200) kept.clear()
  kept.set(name, boxes)
  return boxes
}
