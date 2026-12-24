import { useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { lettersOf, LETTER_LINE, seatsByLetter, seatsInColumns, seatsInLines } from '@/lib/companies/field'
import type { Order } from '@/lib/companies/order'
import { countCompanies } from '@/lib/companies/words'
import { createField, type FieldView } from './draw-field'
import { COMPANY } from './glide'
import { useShared } from './shared'
import type { Size } from './useSize'
import styles from './Field.module.css'

/** The width a dot takes on a small screen, where the field is a band across it. */
const ROOM = { phone: 6, tablet: 7.5 } as const
/** A row right at the top edge is not one the reader reads. */
const ON_SCREEN: IntersectionObserverInit = { rootMargin: '-50px 0px 0px 0px' }

/** Every company as a dot: by letter first, then where the reader's order puts it. */
export default function DotField({ order, open, size, touched, stageRef }: {
  order: Order | null
  /** The place A to Z of the company whose card is open. */
  open: number | null
  size: Size
  touched: boolean
  stageRef: RefObject<HTMLElement | null>
}) {
  const { catalogue, actions, ink, pointed, still } = useShared()
  const { companies } = catalogue
  const fieldRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const drawing = useRef<ReturnType<typeof createField> | null>(null)
  const onScreen = useRef(new Set<number>())
  const view = useRef<FieldView | null>(null)
  const [width, setWidth] = useState(0)
  const shown = useRef(false)

  const letters = useMemo(() => lettersOf(companies.map(({ name }) => name)), [companies])
  const seats = useMemo(() => {
    if (width === 0) return null
    const every = companies.map((_, place) => place)
    const placeOf = ({ symbol }: { symbol: string }) => catalogue.placeOf(symbol)!
    const ranked = order ? order.rows.map(({ company }) => placeOf(company)) : every
    const rest = order ? order.missing.map(placeOf) : []
    const alphabet = size === 'desk' ? seatsByLetter(companies.map(({ name }) => name), width) : seatsInLines(every, [], width, ROOM[size])
    if (size !== 'desk') return { alphabet, now: seatsInLines(ranked, rest, width, ROOM[size]), missing: new Set(rest) }
    return { alphabet, now: order ? seatsInColumns(ranked, rest, width) : alphabet, missing: new Set(rest) }
  }, [catalogue, companies, order, size, width])

  useLayoutEffect(() => {
    const field = fieldRef.current
    if (!field) return
    const measure = () => setWidth(field.clientWidth)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(field)
    return () => observer.disconnect()
  }, [])

  useLayoutEffect(() => {
    view.current = { ink, missing: seats?.missing ?? new Set(), onScreen: order ? onScreen.current : null, pointed: pointed.get(), open }
    drawing.current?.repaint()
  }, [ink, open, order, pointed, seats])

  useLayoutEffect(() => {
    if (!canvasRef.current) return
    const field = createField(canvasRef.current, () => view.current!)
    drawing.current = field
    return () => {
      field.stop()
      drawing.current = null
    }
  }, [])

  // On a small screen the field shows with the list: there the dots leave the alphabet then.
  useLayoutEffect(() => {
    if (!seats) {
      shown.current = false
      return
    }
    const arrives = !shown.current && touched && order !== null
    shown.current = true
    const height = size === 'desk' ? Math.max(letters.length * LETTER_LINE, seats.now.height) : seats.now.height
    drawing.current?.seat(seats.now, { width, height }, { still, origin: arrives ? seats.alphabet : undefined })
    // `touched` only says how the field arrives.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seats, still])

  useEffect(() => pointed.subscribe(() => {
    if (view.current) view.current = { ...view.current, pointed: pointed.get() }
    drawing.current?.repaint()
  }), [pointed])

  useEffect(() => {
    let first = true
    const observer = new IntersectionObserver((entries) => {
      if (first) onScreen.current.clear()
      first = false
      for (const { target, isIntersecting } of entries) {
        const place = Number(target.getAttribute('data-place'))
        if (isIntersecting) onScreen.current.add(place)
        else onScreen.current.delete(place)
      }
      drawing.current?.repaint()
    }, ON_SCREEN)
    stageRef.current?.querySelectorAll(`[${COMPANY}]`).forEach((row) => observer.observe(row))
    return () => observer.disconnect()
  }, [order, stageRef])

  return (
    <>
      <div ref={fieldRef} className={styles.field} style={seats ? { height: `${seats.now.height.toFixed(1)}px` } : undefined}>
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={order ? `${countCompanies(order.rows.length)} in your order, one dot each.` : `${countCompanies(companies.length)}, one dot each, by letter.`}
        />
        {order || size !== 'desk' ? null : (
          <div className={styles.letters}>
            {letters.map((letter, line) => (
              <button key={letter} type="button" style={{ top: line * LETTER_LINE }} aria-label={`Go to ${letter}`} onClick={() => actions.toLetter(letter)}>{letter}</button>
            ))}
          </div>
        )}
      </div>
      <FieldKey order={order} size={size} />
    </>
  )
}

function FieldKey({ order, size }: { order: Order | null; size: Size }) {
  const { catalogue } = useShared()
  const missing = order?.missing.length ?? 0
  if (!order) return <p className={styles.key}><span><b>{catalogue.companies.length}</b> companies</span></p>
  return (
    <p className={styles.key}>
      <span><i data-dot="screen" />On screen</span>
      {size === 'desk' ? <span><i data-dot="company" /><span><b>{order.rows.length}</b> {order.rows.length === 1 ? 'company' : 'companies'}</span></span> : null}
      {missing > 0 ? <span><i data-dot="missing" />{size === 'desk' ? `${missing} missing a figure` : 'Missing a figure'}</span> : null}
    </p>
  )
}
