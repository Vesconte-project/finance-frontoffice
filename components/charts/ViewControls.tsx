'use client'

import { Suspense, useId, useLayoutEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { Check, ChevronDown } from 'lucide-react'
import { usePathname, useSearchParams } from 'next/navigation'
import { CurrencyFace, CurrencyList } from '@/components/stocks/DisplayCurrencySelect'
import currency from '@/components/stocks/DisplayCurrencySelect.module.css'
import Dialog from '@/components/ui/Dialog'
import { useAddressTurn } from '@/hooks/useAddressTurn'
import { useDisplayCurrencies, useDisplayCurrencyParam } from '@/hooks/useDisplayCurrency'
import { offersChoice } from '@/lib/choice'
import { formatInstrumentDate } from '@/lib/instruments/format'
import { cn } from '@/lib/utils'
import { viewDefault, viewValue, withViewParam, type CurrencyView, type PageView as View, type PageViews, type ViewChoice } from '@/lib/view-params'
import styles from './ViewControls.module.css'

const isCurrency = (view: View): view is CurrencyView => view.param === 'currency'
const nameOf = (view: View) => (isCurrency(view) ? 'Currency' : view.label)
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
 * Usage: an instrument page gives `InstrumentFrame` its choices by tab. Elsewhere:
 * `<ViewControls views={[{ param: 'currency', own: 'USD' }, besideChoice(countries), knownOnChoice(dates)]} />`.
 * A new choice is first named in `lib/view-params.ts`. The page reads it with `viewValue`.
 */
export default function ViewControls({ views }: { views: PageViews }) {
  return (
    // Reading the address needs a boundary where a page is built ahead of time.
    <Suspense fallback={null}>
      <LiveViewControls views={views} />
    </Suspense>
  )
}

/**
 * The same on a page that is made for each reader, as the instruments' are. Without a boundary it is there from the first
 * paint: React may send what is inside one after the page, and capsules that come later move it.
 * `places` are those that may still come: each keeps the place of its capsule, whether or not it does. One that is drawn has its own.
 */
export function LiveViewControls({ views, places = [], className }: { views: PageViews; places?: PageViews; /** Of the capsules' own box, which is there only with one in it. */ className?: string }) {
  const shown = views.filter((view) => drawn(view) || (!isCurrency(view) && view.days))
  if (shown.length === 0 && places.length === 0) return null
  return <Controls views={shown} places={places} className={className} />
}

/** A day of the address stands among the options, newest first, so that the reader sees it and can leave it. */
function withAsked(view: ViewChoice, raw: string | null | undefined): ViewChoice {
  const value = viewValue(view, raw)
  if (view.options.some((option) => option.value === value)) return view
  const [first, ...days] = view.options
  return { ...view, options: [first, ...[...days, { value, label: formatInstrumentDate(value) }].sort((a, b) => (a.value < b.value ? 1 : -1))] }
}

function Controls({ views: given, places: kept, className }: { views: readonly View[]; places: readonly View[]; className?: string }) {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const asked = useDisplayCurrencyParam()
  const views = given.flatMap<View>((view) => (isCurrency(view) ? [view] : [withAsked(view, searchParams?.get(view.param))].filter(drawn)))
  const places = kept.filter(({ param }) => !views.some((view) => view.param === param))
  // Which list is open: one choice's, or `all` for the phone's sheet. It is of the page it was opened on, and of a choice that is there.
  const [opened, setOpened] = useState<{ what: string; on: string | null } | null>(null)
  const open = opened && opened.on === pathname && (opened.what === 'all' ? views.length > 1 : views.some((view) => view.param === opened.what)) ? opened.what : null
  const setOpen = (what: string | null) => setOpened(what === null ? null : { what, on: pathname })
  const opener = useRef<HTMLButtonElement | null>(null), capsules = useRef<HTMLDivElement>(null)
  const titleId = useId(), groupId = useId()

  const money = views.find(isCurrency)
  const currencies = useDisplayCurrencies(Boolean(money && !money.codes && open && (open === 'all' || open === 'currency')))
  const available = currencies.status === 'ready' && currencies.payload.available
  const codes = money?.codes?.map((code) => ({ code })) ?? (available ? currencies.payload.currencies : [])
  const options = codes.filter((option) => option.code !== money?.own)
  // As on a company page, a code the site does not convert to is ignored.
  const known = !money?.codes && currencies.status !== 'ready' ? true : options.some((option) => option.code === asked)
  const selected = money && asked && asked !== money.own && known ? asked : null

  // Never the page's own currency in silence for a reader who asked for another.
  const refused = money && asked && asked !== money.own && !selected ? asked : null

  const address = `${pathname}${searchParams?.toString() ? `?${searchParams.toString()}` : ''}`
  const sheet = open === 'all'
  // One list closes on a choice; the sheet stays, since the reader may set two.
  const chosen = () => { if (!sheet) setOpen(null) }
  const [, ask] = useAddressTurn(), choose = (param: View['param'], value: string | null) => ask((query) => withViewParam(`${pathname}${query}`, param, value))
  const show = (what: string, button: HTMLButtonElement) => {
    opener.current = button
    setOpen(what)
  }
  const valueOf = (view: View) => (isCurrency(view) ? selected ?? view.own : viewValue(view, searchParams?.get(view.param)))
  const changed = (view: View) => (isCurrency(view) ? selected !== null : valueOf(view) !== viewDefault(view))
  const labelOf = (view: View) => (isCurrency(view) ? valueOf(view) : view.options.find((option) => option.value === valueOf(view))?.label ?? '')
  const face = (view: View) => (isCurrency(view)
    ? <CurrencyFace listing={view.own} selected={selected} exact={view.exact} />
    : <span className={cn(currency.facePill, styles.pill)} data-changed={changed(view) ? '' : undefined} aria-hidden="true">{labelOf(view)}</span>)
  const changes = views.some(changed)
  // One capsule for all: the first choice, as on a page with one, then whatever the reader changed.
  const held = views.filter((view, index) => index === 0 || changed(view)).map(labelOf).join(', ')

  // On a phone another choice puts one capsule in the place of the one that was there: it takes the focus from it, or the focus that a list gives back.
  useLayoutEffect(() => {
    const all = [...capsules.current?.querySelectorAll<HTMLButtonElement>(':scope > button') ?? []], gone = (one: Element | null) => one !== null && !one.getClientRects().length
    const stands = all.find((one) => !gone(one)) ?? null, focused = all.find((one) => one === document.activeElement) ?? null
    if (gone(opener.current)) opener.current = stands
    if (gone(focused)) stands?.focus({ preventScroll: true })
  }, [views.length])

  if (!views.length && !places.length) return null
  const list = (view: View) => (isCurrency(view) ? (
    <CurrencyList
      listing={view.own}
      note={view.note ? <span className={currency.optionNote}>{view.note}</span> : undefined}
      selected={selected}
      exact={view.exact}
      options={options}
      status={view.codes ? 'ready' : currencies.status === 'loading' ? 'loading' : available ? 'ready' : 'unavailable'}
      hrefFor={(code) => withViewParam(address, 'currency', code)}
      onChoose={chosen}
      onAsk={(code) => choose('currency', code)}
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
              onNavigate={(event) => { event.preventDefault(); choose(view.param, option.value === viewDefault(view) ? null : option.value) }}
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
    <div ref={capsules} className={cn(styles.root, className)} data-view-controls={views.length}>
      {views.map((view) => (
        <button
          key={view.param}
          type="button"
          className={cn(currency.face, views.length > 1 && styles.each)}
          aria-haspopup="dialog"
          aria-expanded={open === view.param}
          aria-label={`${nameOf(view)}: ${labelOf(view)}`}
          onClick={(event) => show(view.param, event.currentTarget)}
        >
          <span className={styles.name} aria-hidden="true">{nameOf(view)}</span>
          {face(view)}
        </button>
      ))}
      {places.map((view) => <span key={view.param} className={cn(currency.face, styles.place, views.length > 0 && styles.each)} data-view-place={view.param} aria-hidden="true"><span className={styles.name}>{nameOf(view)}</span>{face(view)}</span>)}
      {refused ? <span className={styles.refused}>{refused} not offered</span> : null}
      {views.length > 1 ? (
        <button type="button" className={cn(currency.face, styles.all)} aria-haspopup="dialog" aria-expanded={sheet} aria-label={`View: ${views.map((view) => `${nameOf(view)} ${labelOf(view)}`).join(', ')}`} onClick={(event) => show('all', event.currentTarget)}>
          <span className={styles.name} aria-hidden="true">View</span>
          <span className={cn(currency.facePill, styles.pill, styles.held)} data-changed={changes ? '' : undefined} aria-hidden="true">{held}</span>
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
