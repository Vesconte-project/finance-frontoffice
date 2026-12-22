'use client'

import { Suspense, useId, useRef, useState } from 'react'
import Link from 'next/link'
import { Check, ChevronDown } from 'lucide-react'
import { usePathname, useSearchParams } from 'next/navigation'
import { CurrencyFace, CurrencyList } from '@/components/stocks/DisplayCurrencySelect'
import currency from '@/components/stocks/DisplayCurrencySelect.module.css'
import Dialog from '@/components/ui/Dialog'
import { useDisplayCurrencies, useDisplayCurrencyParam } from '@/hooks/useDisplayCurrency'
import { offersChoice } from '@/lib/choice'
import { cn } from '@/lib/utils'
import { viewDefault, viewValue, withViewParam, type ViewChoice } from '@/lib/view-params'
import styles from './ViewControls.module.css'

/** The reader's currency: the same `?currency=` choice as on a company page. */
export type CurrencyView = {
  param: 'currency'
  /** The currency the page's value is quoted in, which is the default. */
  own: string
  /** What stands beside it in the list: "Traded price", "Daily rate". */
  note?: string
  /** Codes, when a page takes fewer than the site converts to. Left out, all of those. */
  codes?: readonly string[]
}
type View = CurrencyView | ViewChoice
/** Three at most: a fourth page-wide choice belongs in the block it changes. */
type Views = readonly [View] | readonly [View, View] | readonly [View, View, View]

const isCurrency = (view: View): view is CurrencyView => view.param === 'currency'
const nameOf = (view: View) => (isCurrency(view) ? 'In' : view.label)
const drawn = (view: View) => (isCurrency(view) ? !view.codes || view.codes.some((code) => code !== view.own) : offersChoice(view.options))

/**
 * The choices that change a whole page: the reader's currency, what it is read against or
 * beside, the date it is read as known on. Each is a capsule like the company page's
 * currency and opens its own list. The choice lives in the address only, the default is not
 * written there, and the tab bar takes it to the next tab.
 *
 * Phone: two or three become one capsule that opens a sheet with all of them; one alone
 * stays as it is.
 *
 * Usage, in `InstrumentFrame`'s `control`:
 * `<ViewControls views={[{ param: 'currency', own: 'USD' }, besideChoice(countries), knownOnChoice(dates)]} />`.
 * A new choice is first named in `lib/view-params.ts`. The page reads it with `viewValue`.
 */
export default function ViewControls({ views }: { views: Views }) {
  const shown = views.filter(drawn)
  if (shown.length === 0) return null
  return (
    // Reading the address needs a boundary where a page is built ahead of time.
    <Suspense fallback={null}>
      <Controls views={shown} />
    </Suspense>
  )
}

function Controls({ views }: { views: readonly View[] }) {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const asked = useDisplayCurrencyParam()
  // Which list is open: one choice's, or `all` for the phone's sheet.
  const [open, setOpen] = useState<string | null>(null)
  const opener = useRef<HTMLButtonElement | null>(null)
  const titleId = useId(), groupId = useId()

  const money = views.find(isCurrency)
  const currencies = useDisplayCurrencies(Boolean(money && !money.codes && open && (open === 'all' || open === 'currency')))
  const available = currencies.status === 'ready' && currencies.payload.available
  const codes = money?.codes?.map((code) => ({ code })) ?? (available ? currencies.payload.currencies : [])
  const options = codes.filter((option) => option.code !== money?.own)
  // As on a company page, a code the site does not convert to is ignored.
  const known = !money?.codes && currencies.status !== 'ready' ? true : options.some((option) => option.code === asked)
  const selected = money && asked && asked !== money.own && known ? asked : null

  const address = `${pathname}${searchParams?.toString() ? `?${searchParams.toString()}` : ''}`
  const sheet = open === 'all'
  // One list closes on a choice; the sheet stays, since the reader may set two.
  const chosen = () => { if (!sheet) setOpen(null) }
  const show = (what: string) => (event: { currentTarget: HTMLButtonElement }) => {
    opener.current = event.currentTarget
    setOpen(what)
  }
  const valueOf = (view: View) => (isCurrency(view) ? selected ?? view.own : viewValue(view, searchParams?.get(view.param)))
  const changed = (view: View) => (isCurrency(view) ? selected !== null : valueOf(view) !== viewDefault(view))
  const labelOf = (view: View) => (isCurrency(view) ? valueOf(view) : view.options.find((option) => option.value === valueOf(view))?.label ?? '')
  const face = (view: View) => (isCurrency(view)
    ? <CurrencyFace listing={view.own} selected={selected} />
    : <span className={cn(currency.facePill, styles.pill)} data-changed={changed(view) ? '' : undefined} aria-hidden="true">{labelOf(view)}</span>)
  const changes = views.filter(changed).length

  const list = (view: View) => (isCurrency(view) ? (
    <CurrencyList
      listing={view.own}
      note={view.note ? <span className={currency.optionNote}>{view.note}</span> : undefined}
      selected={selected}
      options={options}
      status={view.codes ? 'ready' : currencies.status === 'loading' ? 'loading' : available ? 'ready' : 'unavailable'}
      hrefFor={(code) => withViewParam(address, 'currency', code)}
      onChoose={chosen}
    />
  ) : (
    <ul className={cn(currency.list, view.options.length > 6 && currency.grid)} aria-label={view.label}>
      {view.options.map((option) => {
        const current = option.value === valueOf(view)
        return (
          <li key={option.value}>
            <Link
              href={withViewParam(address, view.param, option.value === viewDefault(view) ? null : option.value)}
              replace
              scroll={false}
              prefetch={false}
              className={currency.row}
              aria-current={current ? 'true' : undefined}
              onClick={chosen}
            >
              <span className={styles.option}>{option.label}</span>
              {current ? <Check className={currency.check} size={15} strokeWidth={1.5} aria-hidden="true" /> : null}
            </Link>
          </li>
        )
      })}
    </ul>
  ))
  const listed = views.filter((view) => sheet || view.param === open)

  return (
    <div className={styles.root} data-view-controls={views.length}>
      {views.map((view) => (
        <button
          key={view.param}
          type="button"
          className={cn(currency.face, views.length > 1 && styles.each)}
          aria-haspopup="dialog"
          aria-expanded={open === view.param}
          aria-label={`${nameOf(view)}: ${labelOf(view)}`}
          onClick={show(view.param)}
        >
          <span className={styles.name} aria-hidden="true">{nameOf(view)}</span>
          {face(view)}
        </button>
      ))}
      {views.length > 1 ? (
        <button type="button" className={cn(currency.face, styles.all)} aria-haspopup="dialog" aria-expanded={sheet} aria-label={`View: ${views.map((view) => `${nameOf(view)} ${labelOf(view)}`).join(', ')}`} onClick={show('all')}>
          <span className={styles.name} aria-hidden="true">View</span>
          <span className={cn(currency.facePill, styles.pill)} data-changed={changes ? '' : undefined} aria-hidden="true">{changes ? `${changes} changed` : 'Default'}</span>
        </button>
      ) : null}
      <Dialog open={open !== null} onClose={() => setOpen(null)} labelledBy={titleId} returnFocusRef={opener} className={cn(currency.dialog, styles.dialog)}>
        <div className={currency.panel}>
          <div className={currency.head}><h2 id={titleId} className={currency.title}>{sheet ? 'View' : listed[0] ? nameOf(listed[0]) : 'View'}</h2></div>
          {sheet ? listed.map((view, index) => (
            <details key={view.param} name={groupId} open={index === 0 ? true : undefined} className={styles.group}>
              <summary>
                <span>{nameOf(view)}</span>
                {face(view)}
                <ChevronDown size={16} strokeWidth={1.5} aria-hidden="true" />
              </summary>
              {list(view)}
            </details>
          )) : listed.map((view) => <div key={view.param}>{list(view)}</div>)}
        </div>
      </Dialog>
    </div>
  )
}
