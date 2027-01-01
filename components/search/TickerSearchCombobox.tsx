'use client'

import { History, Loader2, Search } from 'lucide-react'
import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { useScrollRuntime } from '@/components/motion/ScrollRuntime'
import Input from '@/components/ui/Input'
import { buttonClass } from '@/components/ui/Button'
import {
  isListing,
  normalizeTickerSearchQuery,
  tickerEntityDisplayName,
  tickerEntitySiblingListings,
  type SearchIndexItem,
  type SearchMatch,
  type TickerIndexItem,
} from '@/lib/ticker-search'
import { useSearch } from '@/lib/search/use-search'
import { trackEvent } from '@/lib/analytics'
import { INSTRUMENT_KINDS } from '@/lib/instruments/kinds'
import { searchHref } from '@/lib/search/href'
import { flyToTicker } from '@/lib/universe-flight'
import { RECENT_TICKERS_KEPT, readRecentTickers, writeRecentTickers } from '@/lib/recent-tickers'
import { tickerMark } from '@/lib/ticker-mark'
import { cn } from '@/lib/utils'

type TickerSearchComboboxProps = {
  className?: string
  initialValue?: string
  label?: string
  maxSuggestions?: number
  placeholder: string
  /* Cycled through the placeholder as if typed, until the field is first used.
     These are input examples, not data — the accessible name stays
     `placeholder` so a screen reader is never read a moving target. */
  typingHints?: readonly string[]
  routeForTicker: (symbol: string) => string
  /* Replaces opening a company's or fund's page, for a page that shows the ticker itself (the atlas). */
  onPickTicker?: (symbol: string) => void
  submitLabel?: string | null
  variant: 'header' | 'panel'
  /* Told when the suggestions panel opens or closes (the header's backdrop follows it). */
  onOpenChange?: (open: boolean) => void
  /* Company logos beside the plate: the internal header's search only (FV-25). */
  logos?: boolean
}

type DisplaySource = 'recent' | 'featured' | 'result'

type DisplayItem = SearchMatch & {
  displaySource: DisplaySource
}

const NO_RECENT: string[] = []

const rowKey = (row: DisplayItem) => `${row.displaySource}-${row.item.id}`

type DisplaySection = {
  items: DisplayItem[]
  label: string
}

/* Paths compared as the reader would read them (`%5EGSPC` is `^GSPC`). */
function readablePath(path: string): string {
  const bare = path.split(/[?#]/)[0]
  try {
    return decodeURIComponent(bare)
  } catch {
    return bare
  }
}

const never = () => () => undefined

function statusChipClass({ readiness, hasSignals }: TickerIndexItem): string {
  if (readiness?.label === 'Rejected') {
    return 'border-danger/30 bg-danger/10 text-danger'
  }
  if (readiness?.tone === 'missing') {
    return 'border-[var(--line)] bg-[var(--text-muted)] text-[var(--text-muted)]'
  }
  if (readiness?.tone === 'partial' || hasSignals) {
    return 'border-primary/28 bg-primary/10 text-accent-text'
  }
  return 'border-border bg-surface-elevated text-content-muted'
}

/**
 * What a row shows: the name, the code people use for it if there is one, and
 * one quiet line (a company's venue; what anything else is; that its figures are
 * invented, when they are).
 */
function rowParts(item: SearchIndexItem) {
  if (isListing(item)) {
    const { venue, ...mark } = tickerMark(item.symbol, item.exchange)
    const line = item.kind === 'fund' ? [item.line ?? INSTRUMENT_KINDS.fund.label, venue].filter(Boolean).join(' · ') : venue
    return {
      name: tickerEntityDisplayName(item),
      code: item.symbol,
      mark,
      line,
      otherListings: tickerEntitySiblingListings(item)?.filter((symbol) => symbol !== item.symbol) ?? [],
      logo: item.logo,
      // No "Tracked" cue: every company the index lists is tracked, so the word told
      // the reader nothing (round 4 follow-up, founder 2026-12-02).
      status: item.readiness && item.readiness.label !== 'Tracked' ? { label: item.readiness.label, className: statusChipClass(item) } : null,
    }
  }
  return {
    name: item.name,
    code: item.code,
    mark: item.code ? { code: item.code, suffix: null } : null,
    line: [item.line ?? INSTRUMENT_KINDS[item.kind].label, item.beingBuilt && 'Being built'].filter(Boolean).join(' · '),
    otherListings: [],
    logo: undefined,
    status: null,
  }
}

/* The company's logo, ours (stored and served from our origin), decorative:
   the row's name is read once. A missing or broken file leaves the empty tile. */
function TickerLogo({ src }: { src?: string }) {
  const [failed, setFailed] = useState(false)
  const shown = Boolean(src) && !failed
  return (
    <span className="ticker-search__logo" aria-hidden="true" data-empty={shown ? undefined : ''}>
      {shown ? (
        // eslint-disable-next-line @next/next/no-img-element -- a 24 px same-origin mark; next/image adds nothing here
        <img src={src} alt="" width={18} height={18} loading="lazy" decoding="async" draggable={false} onError={() => setFailed(true)} />
      ) : null}
    </span>
  )
}

export default function TickerSearchCombobox({
  className,
  initialValue = '',
  label,
  maxSuggestions = 8,
  placeholder,
  typingHints,
  routeForTicker,
  onPickTicker,
  submitLabel = null,
  variant,
  onOpenChange,
  logos = false,
}: TickerSearchComboboxProps) {
  const router = useRouter()
  const pathname = usePathname()
  const { runtime } = useScrollRuntime()
  // A company picked here opens at its top. The router's own scroll is undone
  // by Lenis on a page it drives, so the reader landed mid-page, with no name,
  // price or chart in view (critic P1, round 4; also on main).
  const openAtTopRef = useRef<string | null>(null)
  useEffect(() => {
    if (openAtTopRef.current === null || openAtTopRef.current !== readablePath(pathname)) return
    openAtTopRef.current = null
    runtime.scrollTo(0, { smooth: false })
  }, [pathname, runtime])
  const [search, setSearch] = useState(initialValue)
  // The marked row by its own id, so rows that arrive later never move the mark to another one.
  const [highlighted, setHighlighted] = useState<string | null>(null)
  // A new starting value replaces what the field holds.
  const [startedFrom, setStartedFrom] = useState(initialValue)
  if (startedFrom !== initialValue) {
    setStartedFrom(initialValue)
    setSearch(initialValue)
    setHighlighted(null)
  }
  const [typedHint, setTypedHint] = useState<string | null>(null)
  const [caretOn, setCaretOn] = useState(true)
  const lastKeystrokeAt = useRef(0)
  // This browser's recent picks, read once per field, and only after hydration: the server has none.
  const inBrowser = useSyncExternalStore(never, () => true, () => false)
  const [storedRecent, setRecentTickers] = useState<string[] | null>(null)
  if (inBrowser && storedRecent === null) setRecentTickers(readRecentTickers())
  const recentTickers = storedRecent ?? NO_RECENT
  const [isOpen, setIsOpen] = useState(false)
  const { answer, shown, loading, failed, pausedFor, retry, settle } = useSearch({ words: search, recent: recentTickers, on: inBrowser && isOpen })
  // Which press of Enter is still waiting for its answer: other words, Escape or a row picked give it up.
  const submission = useRef(0)
  const blurTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const [maxPanelHeight, setMaxPanelHeight] = useState<number | null>(null)
  const inputId = useId()
  const listboxId = `${inputId}-listbox`
  const normalizedSearch = normalizeTickerSearchQuery(search)

  const hintsActive = !!typingHints?.length && !isOpen && !search
  // Used, the field shows its real placeholder again, and the next round of hints starts from it.
  if (!hintsActive && typedHint !== null) setTypedHint(null)
  useEffect(() => {
    if (!hintsActive || !typingHints?.length) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    let cancelled = false
    let timer: ReturnType<typeof setTimeout> | null = null
    // The first thing erased is the real placeholder, so the hint grows out of
    // the label the field already had instead of replacing it in one frame.
    let current = placeholder
    let index = -1
    let cut = placeholder.length
    let erasing = true

    const step = () => {
      if (cancelled) return
      // Idle in a background tab rather than typing to nobody.
      if (document.hidden) {
        timer = setTimeout(step, 400)
        return
      }
      cut += erasing ? -1 : 1
      lastKeystrokeAt.current = Date.now()
      setTypedHint(current.slice(0, cut))

      let wait = erasing ? 55 : 120
      if (!erasing && cut >= current.length) {
        erasing = true
        wait = 2800
      } else if (erasing && cut <= 0) {
        erasing = false
        index += 1
        current = typingHints[index % typingHints.length]
        wait = 700
      }
      timer = setTimeout(step, wait)
    }

    // The hints are a nudge for someone who has not acted, not an animation that
    // plays at everyone. The real placeholder holds well past the point where a
    // visitor who knew what they wanted would already be typing — and note this
    // clock starts at mount, roughly a second before the field finishes
    // arriving. The same wait is the pause before hints return once someone
    // opens the field and leaves without typing.
    timer = setTimeout(step, 7000)
    return () => {
      cancelled = true
      if (timer) clearTimeout(timer)
    }
  }, [hintsActive, typingHints, placeholder])

  // A real caret holds steady while characters are landing and blinks once the
  // typing pauses. A block that never blinks reads as a glyph, not a cursor.
  useEffect(() => {
    if (!hintsActive) return
    const id = setInterval(() => {
      if (Date.now() - lastKeystrokeAt.current < 400) {
        setCaretOn(true)
        return
      }
      setCaretOn((on) => !on)
    }, 530)
    return () => clearInterval(id)
  }, [hintsActive])

  useEffect(() => {
    return () => {
      if (blurTimeoutRef.current) clearTimeout(blurTimeoutRef.current)
    }
  }, [])

  // The dropdown's fixed 28rem cap assumes a full screen below the field. Once
  // the on-screen keyboard opens, visualViewport shrinks to the space above
  // it — cap the panel to whatever of that actually remains below the field,
  // instead of letting the keyboard just cover the rest of the suggestions.
  useEffect(() => {
    if (!isOpen) return
    const viewport = window.visualViewport
    const recompute = () => {
      const scrollEl = scrollRef.current
      if (!scrollEl) return
      const viewportHeight = viewport?.height ?? window.innerHeight
      const fieldTop = scrollEl.getBoundingClientRect().top
      const available = viewportHeight - fieldTop - 12
      setMaxPanelHeight(Math.max(120, Math.min(448, available)))
    }
    recompute()
    viewport?.addEventListener('resize', recompute)
    viewport?.addEventListener('scroll', recompute)
    window.addEventListener('resize', recompute)
    return () => {
      viewport?.removeEventListener('resize', recompute)
      viewport?.removeEventListener('scroll', recompute)
      window.removeEventListener('resize', recompute)
    }
  }, [isOpen])

  const resultSuggestions = useMemo<DisplayItem[]>(
    () => (normalizedSearch && shown ? shown.matches.map((match) => ({ ...match, displaySource: 'result' as const })) : []),
    [normalizedSearch, shown],
  )

  // A settled query, not a keystroke: how long it was and how many rows it found, never the words.
  const found = normalizedSearch && answer ? answer.matches.length : null
  useEffect(() => {
    const query = normalizedSearch
    if (query.length < 2 || found === null) return

    const timer = setTimeout(() => {
      trackEvent('search_query', {
        query_length: query.length,
        result_count: found,
        has_results: found > 0,
        variant,
      })
    }, 900)

    return () => clearTimeout(timer)
  }, [normalizedSearch, found, variant])

  const recentSuggestions = useMemo<DisplayItem[]>(
    () => (shown?.recent ?? []).map((item) => ({ item, displaySource: 'recent' as const })),
    [shown],
  )

  const featuredSuggestions = useMemo<DisplayItem[]>(
    () => (shown?.featured ?? []).map((item) => ({ item, displaySource: 'featured' as const })),
    [shown],
  )

  const sections = useMemo<DisplaySection[]>(() => {
    if (normalizedSearch.length > 0) {
      const nextSections: DisplaySection[] = []

      if (resultSuggestions.length > 0) {
        nextSections.push({
          label: '',
          items: resultSuggestions,
        })
      }

      return nextSections
    }

    const nextSections: DisplaySection[] = []
    if (recentSuggestions.length > 0) {
      nextSections.push({ label: '', items: recentSuggestions })
    }
    if (featuredSuggestions.length > 0) {
      nextSections.push({
        label: '',
        items: featuredSuggestions,
      })
    }
    return nextSections
  }, [
    featuredSuggestions,
    normalizedSearch.length,
    recentSuggestions,
    resultSuggestions,
  ])

  const visibleSections = useMemo<DisplaySection[]>(() => {
    let remaining = Math.max(1, maxSuggestions)

    return sections.flatMap((section) => {
      if (remaining <= 0) return []
      const items = section.items.slice(0, remaining)
      remaining -= items.length
      return items.length > 0 ? [{ ...section, items }] : []
    })
  }, [maxSuggestions, sections])

  const selectableItems = useMemo(() => visibleSections.flatMap((section) => section.items), [visibleSections])
  // Logos belong to the internal header's search only (the homepage hero and
  // pill, the phone sheet and the ticker controls keep the plate), and follow the
  // list, not the rows on show, so the column and the panel's width do not come
  // and go while the reader types.
  const withLogos = logos && shown?.logos === true
  const shouldShowDropdown = isOpen && (sections.length > 0 || normalizedSearch.length > 0)
  const onOpenChangeRef = useRef(onOpenChange)
  useEffect(() => {
    onOpenChangeRef.current = onOpenChange
  }, [onOpenChange])
  useEffect(() => {
    onOpenChangeRef.current?.(shouldShowDropdown)
  }, [shouldShowDropdown])
  const highlightedIndex = selectableItems.findIndex((row) => rowKey(row) === highlighted)
  const highlightedItem = highlightedIndex >= 0 ? selectableItems[highlightedIndex] : undefined
  const activeDescendantId = highlightedItem
    ? `${listboxId}-option-${highlightedItem.displaySource}-${highlightedItem.item.id}`
    : undefined

  function pushRecent(id: string) {
    setRecentTickers((prev) => {
      const next = [id, ...(prev ?? NO_RECENT).filter((value) => value !== id)].slice(0, RECENT_TICKERS_KEPT)
      writeRecentTickers(next)
      return next
    })
  }

  function handleSearchChange(nextValue: string) {
    setSearch(nextValue)
    submission.current += 1
    // Other results: the row marked among the old ones is not chosen in the new ones.
    if (normalizeTickerSearchQuery(nextValue) !== normalizedSearch) setHighlighted(null)
    setIsOpen(true)
  }

  function openRow(match: SearchMatch, source = 'suggestion', found = resultSuggestions.length) {
    const { item, tab } = match
    const symbol = isListing(item) ? item.symbol : null
    submission.current += 1
    // Which row it was is not recorded.
    trackEvent('search_result_select', {
      kind: item.kind,
      source,
      variant,
      query_length: search.trim().length,
      result_count: found,
    })
    pushRecent(item.id)
    setSearch(symbol ?? item.name)
    setIsOpen(false)
    setHighlighted(null)
    if (onPickTicker && symbol) {
      onPickTicker(symbol)
      return
    }
    // From the homepage, the flight into the ticker page starts now, while
    // the page loads (lib/universe-flight).
    if (symbol) flyToTicker(symbol)
    const route = symbol && !tab ? routeForTicker(symbol) : searchHref(match)
    const target = readablePath(route)
    if (target === readablePath(pathname)) runtime.scrollTo(0, { smooth: false })
    else openAtTopRef.current = target
    router.push(route)
  }

  /* The first row for the words as they are now, never for the ones before: when it is not here yet it opens as it arrives. */
  async function submitSearch() {
    if (!normalizedSearch) return
    const turn = ++submission.current
    if (failed) retry()
    const now = answer ?? await settle()
    if (turn !== submission.current) return
    if (now?.matches[0]) openRow(now.matches[0], 'submit', now.matches.length)
    else setIsOpen(true)
  }

  function cancelBlurClose() {
    if (!blurTimeoutRef.current) return
    clearTimeout(blurTimeoutRef.current)
    blurTimeoutRef.current = null
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown') {
      if (!selectableItems.length) return
      event.preventDefault()
      setIsOpen(true)
      setHighlighted(rowKey(selectableItems[(highlightedIndex + 1) % selectableItems.length]))
      return
    }

    if (event.key === 'ArrowUp') {
      if (!selectableItems.length) return
      event.preventDefault()
      setIsOpen(true)
      setHighlighted(rowKey(selectableItems[highlightedIndex <= 0 ? selectableItems.length - 1 : highlightedIndex - 1]))
      return
    }

    if (event.key === 'Escape') {
      submission.current += 1
      setIsOpen(false)
      setHighlighted(null)
      return
    }

    if (event.key === 'Enter') {
      event.preventDefault()
      if (isOpen && highlightedIndex >= 0 && highlightedIndex < selectableItems.length) {
        const selected = selectableItems[highlightedIndex]
        if (selected) openRow(selected)
        return
      }

      void submitSearch()
    }
  }

  function renderSuggestion(row: DisplayItem, index: number) {
    const { name, code, mark, line, otherListings, logo, status } = rowParts(row.item)
    const optionId = `${listboxId}-option-${row.displaySource}-${row.item.id}`
    const recent = row.displaySource === 'recent'
    // Read as "Name, TICKER, Venue": the symbol whole ("NOVO-B.CO"), though the
    // chip splits it for the eye, then whatever else the row shows.
    const accessibleName = [
      name,
      code,
      line,
      otherListings.length ? `Also ${otherListings.join(', ')}` : null,
      recent ? 'Recent' : null,
      status?.label,
    ]
      .filter(Boolean)
      .join(', ')
    return (
      <li key={`${row.displaySource}-${row.item.id}`} role="presentation">
        <button
          id={optionId}
          type="button"
          role="option"
          tabIndex={-1}
          aria-selected={index === highlightedIndex}
          aria-label={accessibleName}
          data-highlighted={index === highlightedIndex ? 'true' : undefined}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => openRow(row)}
          className={cn(
            'ticker-search__option state-interactive grid w-full cursor-pointer items-center rounded-md border text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/45 focus-visible:ring-inset',
            index === highlightedIndex ? 'bg-surface-hover' : 'hover:bg-surface-elevated'
          )}
        >
          {withLogos ? <TickerLogo key={logo ?? 'none'} src={logo} /> : null}
          <span className="ticker-search__option-content min-w-0">
            {/* The name leads (it is what readers know); the ticker as listed sits
                right after it, its local code with the venue suffix dimmed, and
                never truncates or wraps: a long name gives way first. */}
            <span className="ticker-search__line">
              <span className="ticker-search__name min-w-0 truncate" title={name}>
                {name}
              </span>
              {mark ? (
                <span
                  className="ticker-search__mark numeric-tabular"
                  data-numeric-code={/^\d/.test(mark.code) ? '' : undefined}
                >
                  <span className="ticker-search__mark-code">{mark.code}</span>
                  {mark.suffix ? <span className="ticker-search__mark-suffix">{mark.suffix}</span> : null}
                </span>
              ) : null}
            </span>
            {line || recent || otherListings.length ? (
              <span className="ticker-search__meta">
                {line ? <span className="ticker-search__venue">{line}</span> : null}
                {otherListings.length ? (
                  <span className="ticker-search__also">Also {otherListings.join(', ')}</span>
                ) : null}
                {recent ? (
                  <span className="ticker-search__source">
                    <History className="h-3.5 w-3.5" aria-hidden="true" />
                    Recent
                  </span>
                ) : null}
              </span>
            ) : null}
          </span>
          {status ? (
            <span className="ticker-search__trail flex shrink-0 items-center gap-2 text-right">
              <span className={cn('ticker-search__status-chip rounded-md border px-1.5 py-0.5 text-micro', status.className)}>
                {status.label}
              </span>
            </span>
          ) : null}
        </button>
      </li>
    )
  }

  const inputClassName =
    variant === 'header'
      ? 'ticker-search__input no-lift-interaction h-12 rounded-[8px] border-[var(--text)] bg-[var(--surface)] pl-11 pr-10 placeholder:text-[var(--text-muted)] focus-visible:border-[var(--accent)]'
      : 'ticker-search__input h-11 pr-24 pl-9 uppercase'

  const panelClassName =
    variant === 'header'
      ? 'ticker-search__panel mt-2 rounded-[8px] border border-[var(--line)] bg-[var(--surface)]'
      : 'mt-1 rounded-[8px] border border-[var(--line)] bg-[var(--surface)]'

  return (
    <div
      className={cn('ticker-search__root relative', className)}
      data-open={shouldShowDropdown ? 'true' : 'false'}
    >
      {label ? <label htmlFor={inputId} className="text-filter-label mb-2 block">{label}</label> : null}

      <Search
        className={cn(
          'ticker-search__icon pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-content-muted',
          label ? 'top-[calc(50%+17px)]' : 'left-4'
        )}
      />

      <Input
        id={inputId}
        type="text"
        value={search}
        onChange={(event) => handleSearchChange(event.target.value)}
        onKeyDown={onKeyDown}
        onFocus={() => {
          cancelBlurClose()
          setIsOpen(true)
          if (failed) retry()
        }}
        onBlur={() => {
          cancelBlurClose()
          blurTimeoutRef.current = setTimeout(() => {
            setIsOpen(false)
            blurTimeoutRef.current = null
          }, 120)
        }}
        placeholder={typedHint === null ? placeholder : `${typedHint}${caretOn ? '\u258f' : ' '}`}
        className={inputClassName}
        role="combobox"
        aria-expanded={shouldShowDropdown}
        aria-autocomplete="list"
        aria-controls={listboxId}
        aria-activedescendant={shouldShowDropdown ? activeDescendantId : undefined}
        aria-haspopup="listbox"
        aria-label={label ? undefined : placeholder}
        // Keeps browser form history out of the suggestions. Chrome's
        // password/card/address bar is not reached by this; see
        // TapToActivateField.
        autoComplete="off"
        autoCapitalize="characters"
        autoCorrect="off"
        spellCheck={false}
      />

      {submitLabel ? (
        <button
          type="button"
          onClick={() => void submitSearch()}
          className={cn(buttonClass({ variant: 'primary', size: 'sm' }), 'absolute right-1.5 top-1.5 h-8')}
        >
          {submitLabel}
        </button>
      ) : null}

      {loading ? (
        <div
          className={cn(
            'pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-content-muted',
            submitLabel ? 'right-16' : ''
          )}
        >
          <Loader2 className="h-4 w-4 animate-spin" />
        </div>
      ) : null}

      {/* `overflow-clip`, not `overflow-hidden`: the panel opens from max-height 0, and a
          hidden-overflow box is still a scroll container. A row brought into view while the
          panel was still shut scrolled it by a row, so the press landed on the panel's edge,
          took focus from the field and picked nothing. Only the inner list scrolls. */}
      <div
        id={listboxId}
        className={cn('absolute left-0 right-0 top-full z-50 overflow-clip', panelClassName)}
        role="listbox"
        aria-label="Suggestions"
        aria-busy={loading}
        data-open={shouldShowDropdown ? 'true' : 'false'}
        data-query={normalizedSearch.length > 0 ? 'true' : 'false'}
        aria-hidden={!shouldShowDropdown}
        inert={!shouldShowDropdown ? true : undefined}
      >
          <div
            ref={scrollRef}
            data-lenis-prevent
            data-logos={withLogos ? '' : undefined}
            className="ticker-search__scroll max-h-[28rem] overflow-auto p-1.5"
            style={{
              ...(maxPanelHeight != null ? { maxHeight: `${maxPanelHeight}px` } : {}),
            }}
          >
            {visibleSections.map((section, sectionGroupIndex) => {
              let runningIndex = 0
              for (const previousSection of visibleSections) {
                if (previousSection === section) break
                runningIndex += previousSection.items.length
              }

              return (
                <div
                  key={`section-${sectionGroupIndex}`}
                  className={sectionGroupIndex > 0 ? 'border-t border-border/70' : undefined}
                >
                  {section.label ? (
                    <div className="px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-content-muted/90">
                      {section.label}
                    </div>
                  ) : null}
                  <ul role="presentation">
                    {section.items.map((item, sectionIndex) => renderSuggestion(item, runningIndex + sectionIndex))}
                  </ul>
                </div>
              )
            })}

            {loading && normalizedSearch.length > 0 && !shown ? (
              <div role="status" className="flex items-center gap-2 border-t border-border/70 px-4 py-4 text-body-sm text-content-secondary">
                <Loader2 className="h-4 w-4 animate-spin text-brand-spark" aria-hidden="true" />
                Loading…
              </div>
            ) : null}

            {failed && normalizedSearch.length > 0 ? (
              <div role="status" className="border-t border-border/70 px-4 py-4">
                <div className="text-body-sm text-content-primary">Search isn’t working right now.</div>
                {/* The field keeps the keyboard: Enter there does the same. */}
                <button
                  type="button"
                  tabIndex={-1}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={retry}
                  className={cn(buttonClass({ variant: 'secondary', size: 'sm' }), 'mt-2')}
                >
                  Try again
                </button>
                <span className="sr-only">Press Enter to try again.</span>
              </div>
            ) : null}

            {pausedFor !== null && normalizedSearch.length > 0 ? (
              <div role="status" className="border-t border-border/70 px-4 py-4">
                <div className="text-body-sm text-content-primary">That was a lot of searches in a short time.</div>
                <div className="mt-1 text-caption text-content-muted">
                  Search continues by itself in {pausedFor === 1 ? '1 second' : `${pausedFor} seconds`}.
                </div>
              </div>
            ) : null}

            {shown && normalizedSearch.length > 0 && resultSuggestions.length === 0 ? (
              <div role="status" className="border-t border-border/70 px-4 py-4">
                <div className="text-body-sm text-content-primary">No match found.</div>
                <div className="mt-1 text-caption text-content-muted">Try another name or code.</div>
              </div>
            ) : null}
          </div>
      </div>
    </div>
  )
}
