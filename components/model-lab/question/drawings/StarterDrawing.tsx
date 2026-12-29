import { written } from '@/lib/model-lab/question/numbers'
import type { Starter } from '@/lib/model-lab/question/types'
import DrawingKey from './DrawingKey'
import styles from './StarterDrawing.module.css'

/** The small drawing of a starter question. Its names are `StarterKey`, which stands where the card wants it. */
export type StarterDrawingProps = Readonly<{ starter: Starter }>

const WIDTH = 300, HEIGHT = 100
/** A place is close enough at a tenth of a pixel. */
const tenth = (place: number) => Math.round(place * 10) / 10
const time = (day: string) => Date.parse(`${day}T00:00:00Z`)

export default function StarterDrawing({ starter }: StarterDrawingProps) {
  const { drawing, names = [], first_year: first, last_year: last } = starter
  if (!drawing || drawing.day.length < 2) return null
  const { day, a, b, value, events = [], newest } = drawing
  const from = time(day[0]), to = time(day[day.length - 1])
  const x = (at: string) => ((time(at) - from) / (to - from || 1)) * WIDTH
  // Two changes are drawn as what they add up to, each from the same start.
  const added = (changes: readonly number[]) => changes.reduce<number[]>((sums, change) => [...sums, (sums.at(-1) ?? 0) + Math.log1p(Math.max(-99, change) / 100)], [])
  const lines = [...(a ? [{ look: 'ink', values: added(a) }] : []), ...(b ? [{ look: 'measure', values: added(b) }] : []), ...(value ? [{ look: 'measure', values: value }] : [])]
  const all = lines.flatMap((line) => line.values), low = Math.min(...all), high = Math.max(...all)
  const y = (of: number) => 4 + (1 - (of - low) / (high - low || 1)) * (HEIGHT - 8)
  const place = newest && value ? y(newest.value) : null
  return (
    <div className={styles.starter} data-newest={place === null ? undefined : ''} data-events={events.length ? '' : undefined} data-starter-drawing="">
      <div className={styles.plot}>
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none" role="img" aria-label={`${names.join(', ')}${first && last ? `, ${first} to ${last}` : ''}`}>
          {lines.map(({ look, values }, index) => <path key={index} data-look={look} vectorEffect="non-scaling-stroke" d={values.map((one, at) => `${at ? 'L' : 'M'}${tenth(x(day[at]))} ${tenth(y(one))}`).join('')} />)}
        </svg>
        {newest && place !== null ? <span className={styles.newest} style={{ top: `${Math.max(0, Math.min(100, (place / HEIGHT) * 100))}%` }}><i aria-hidden="true" /><b>{written(newest.value, newest.unit)}</b></span> : null}
      </div>
      {events.length ? <span className={styles.events} aria-hidden="true">{events.map((at) => <i key={at} style={{ left: `${Math.max(0, Math.min(100, (x(at) / WIDTH) * 100))}%` }} />)}</span> : null}
    </div>
  )
}

/** What the lines of the small drawing are, and their years. */
export function StarterKey({ starter }: StarterDrawingProps) {
  const { drawing, names = [], first_year: first, last_year: last, counted } = starter
  if (!drawing) return null
  const looks = drawing.b ? (['measure', 'ink'] as const) : (['measure'] as const)
  return (
    <div className={styles.key}>
      <DrawingKey items={[...names.slice(0, looks.length).map((label, index) => ({ look: looks[index], label })), ...(drawing.events?.length && counted ? [{ look: 'ink' as const, label: counted.says }] : [])]} end={first && last ? `${first} to ${last}` : undefined} />
    </div>
  )
}
