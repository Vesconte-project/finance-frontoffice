'use client'

import { browserRead } from '@/lib/read-client'

import { History, Loader2, Search } from 'lucide-react'
import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { useScrollRuntime } from '@/components/motion/ScrollRuntime'
import Input from '@/components/ui/Input'
import { buttonClass } from '@/components/ui/Button'
import {
  filterTickerIndexItems,
  getFeaturedTickerIndexResults,
  normalizeTickerIndexPayload,
  normalizeTickerSearchQuery,
  tickerEntityDisplayName,
  tickerEntitySiblingListings,
  tickerIndexItemToSearchResult,
  type CachedTickerIndex,
  type TickerIndexItem,
  type TickerIndexPayload,
  type TickerSearchResult,
} from '@/lib/ticker-search'
import { trackEvent } from '@/lib/analytics'
import { flyToTicker } from '@/lib/universe-flight'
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
  /* Replaces opening the ticker's page, for a page that shows the ticker itself (the atlas). */
  onPickTicker?: (symbol: string) => void
  submitLabel?: string | null
  variant: 'header' | 'panel'
  /* Told when the suggestions panel opens or closes (the header's backdrop follows it). */
  onOpenChange?: (open: boolean) => void
  /* Company logos beside the plate: the internal header's search only (FV-25). */
  logos?: boolean
}

type DisplaySource = 'recent' | 'featured' | 'result'

type DisplayItem = TickerSearchResult & {
  displaySource: DisplaySource
}

type DisplaySection = {
  items: DisplayItem[]
  label: string
}

const RECENT_TICKERS_STORAGE_KEY = 'spy_recent_tickers_v1'
const TICKER_INDEX_STORAGE_KEY = 'spy_ticker_index_v1'

let memoryTickerIndex: CachedTickerIndex | null = null

/* Paths compared as the reader would read them (`%5EGSPC` is `^GSPC`). */
function readablePath(path: string): string {
  const bare = path.split(/[?#]/)[0]
  try {
    return decodeURIComponent(bare)
  } catch {
    return bare
  }
}
let memoryTickerIndexPromise: Promise<CachedTickerIndex | null> | null = null
const tickerIndexListeners = new Set<() => void>()

/* Every search on the page shares one copy of the index; the compact header
   reads the current company's name from the same copy (`useIndexedTicker`). */
function keepTickerIndex(next: CachedTickerIndex) {
  if (memoryTickerIndex === next) return
  memoryTickerIndex = next
  for (const listener of tickerIndexListeners) listener()
}

function subscribeTickerIndex(listener: () => void) {
  tickerIndexListeners.add(listener)
  return () => {
    tickerIndexListeners.delete(listener)
  }
}

/**
 * The index entry for a symbol, from the copy the header search already loaded
 * (it is fetched once and filtered locally; this makes no request of its own).
 * A sibling listing (SAP.DE for the collapsed SAP row) finds its entity's row.
 */
export function useIndexedTicker(symbol: string | null): TickerIndexItem | null {
  const index = useSyncExternalStore(subscribeTickerIndex, () => memoryTickerIndex, () => null)
  return useMemo(() => {
    if (!symbol || !index) return null
    return (
      index.items.find((item) => item.symbol === symbol) ??
      index.items.find((item) => item.siblingSymbols?.includes(symbol)) ??
      null
    )
  }, [index, symbol])
}

function readSessionTickerIndex(): CachedTickerIndex | null {
  if (typeof window === 'undefined') return null

  try {
    const raw = window.sessionStorage.getItem(TICKER_INDEX_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Record<string, unknown>
    const normalized = normalizeTickerIndexPayload(parsed, typeof parsed.etag === 'string' ? parsed.etag : null)
    return normalized
  } catch {
    return null
  }
}

function writeSessionTickerIndex(value: CachedTickerIndex): void {
  if (typeof window === 'undefined') return

  try {
    window.sessionStorage.setItem(TICKER_INDEX_STORAGE_KEY, JSON.stringify(value))
  } catch {
    // Ignore session storage errors.
  }
}

async function fetchTickerIndex(
  existing: CachedTickerIndex | null
): Promise<CachedTickerIndex | null> {
  const response = await browserRead('/api/tickers/index', {
    cache: 'no-store',
    // Include the response body and any retry delays in the loading deadline.
    signal: AbortSignal.timeout(6000),
    headers: existing?.etag ? { 'If-None-Match': existing.etag } : undefined,
  })

  if (response.status === 304) {
    return existing
  }
  if (!response.ok) {
    let errorCode = ''
    try {
      const payload = (await response.clone().json()) as { error?: unknown }
      if (typeof payload.error === 'string' && payload.error.trim()) {
        errorCode = `: ${payload.error.trim()}`
      }
    } catch {
      // Keep the status-only error when the proxy response is not JSON.
    }
    throw new Error(`ticker index request failed (${response.status})${errorCode}`)
  }

  const payload = (await response.json()) as TickerIndexPayload
  return normalizeTickerIndexPayload(payload, response.headers.get('etag'))
}

async function loadTickerIndex(): Promise<CachedTickerIndex | null> {
  if (memoryTickerIndexPromise) return memoryTickerIndexPromise

  const existing = memoryTickerIndex ?? readSessionTickerIndex()
  if (!memoryTickerIndex && existing) {
    keepTickerIndex(existing)
  }

  memoryTickerIndexPromise = fetchTickerIndex(existing)
    .then((next) => {
      if (next) {
        keepTickerIndex(next)
        writeSessionTickerIndex(next)
        return next
      }
      return existing
    })
    .finally(() => {
      memoryTickerIndexPromise = null
    })

  return memoryTickerIndexPromise
}

function sourceChipClass(item: DisplayItem): string {
  if (item.readiness?.label === 'Rejected') {
    return 'border-danger/30 bg-danger/10 text-danger'
  }
  if (item.readiness?.tone === 'missing') {
    return 'border-[var(--line)] bg-[var(--text-muted)] text-[var(--text-muted)]'
  }
  if (item.readiness?.tone === 'partial') {
    return 'border-primary/28 bg-primary/10 text-accent-text'
  }
  if (item.tone === 'bullish') {
    return 'signal-bg-bullish signal-bullish border-[var(--bull-200)]'
  }
  if (item.tone === 'bearish') {
    return 'signal-bg-bearish signal-bearish border-[var(--bear-200)]'
  }
  if (item.tone === 'neutral') {
    return 'signal-bg-neutral signal-neutral border-[var(--neutral-200)]'
  }
  if (item.hasSignals) {
    return 'border-primary/28 bg-primary/10 text-accent-text'
  }
  return 'border-border bg-surface-elevated text-content-muted'
}

function sourceLabel(item: DisplayItem): string | null {
  // No "Tracked" cue: every company the index lists is tracked, so the word told
  // the reader nothing, and the index's `hasSignals` (which drew it) has been
  // false for every row since 2026-10-17 (finance-backend d0f2ccf)
  // (round 4 follow-up, founder 2026-12-02).
  if (item.readiness && item.readiness.label !== 'Tracked') return item.readiness.label
  if (item.convictionPct !== null) return `${item.convictionPct}%`
  return null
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

function rightSubLabel(item: DisplayItem): string | null {
  if (item.convictionPct !== null && item.tone) return item.tone.toUpperCase()
  return null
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
  const [typedHint, setTypedHint] = useState<string | null>(null)
  const [caretOn, setCaretOn] = useState(true)
  const lastKeystrokeAt = useRef(0)
  const [tickerIndex, setTickerIndex] = useState<CachedTickerIndex | null>(memoryTickerIndex)
  const [recentTickers, setRecentTickers] = useState<string[]>([])
  const [isOpen, setIsOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [hasLoadedIndexOnce, setHasLoadedIndexOnce] = useState(Boolean(memoryTickerIndex?.items.length))
  const [loadAttemptToken, setLoadAttemptToken] = useState(0)
  const [highlightedIndex, setHighlightedIndex] = useState(-1)
  const blurTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const [maxPanelHeight, setMaxPanelHeight] = useState<number | null>(null)
  const inputId = useId()
  const listboxId = `${inputId}-listbox`
  const normalizedSearch = normalizeTickerSearchQuery(search)

  const hintsActive = !!typingHints?.length && !isOpen && !search
  useEffect(() => {
    if (!hintsActive || !typingHints?.length) {
      setTypedHint(null)
      return
    }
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
    setSearch(initialValue)
  }, [initialValue])

  useEffect(() => {
    if (memoryTickerIndex) {
      setTickerIndex(memoryTickerIndex)
      setHasLoadedIndexOnce(memoryTickerIndex.items.length > 0)
    }

    const cached = readSessionTickerIndex()
    if (!memoryTickerIndex && cached) {
      keepTickerIndex(cached)
      setTickerIndex(cached)
      if (cached.items.length > 0) {
        setHasLoadedIndexOnce(true)
      }
    }

    setLoadAttemptToken((value) => value + 1)
  }, [])

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(RECENT_TICKERS_STORAGE_KEY)
      if (!raw) return
      const parsed = JSON.parse(raw) as unknown
      if (!Array.isArray(parsed)) return
      const next = parsed
        .filter((value): value is string => typeof value === 'string')
        .map((value) => value.trim().toUpperCase())
        .filter((value) => /^[A-Z0-9][A-Z0-9.\-]{0,9}$/.test(value))
        .slice(0, 6)
      setRecentTickers(next)
    } catch {
      setRecentTickers([])
    }
  }, [])

  useEffect(() => {
    if (loadAttemptToken === 0) return

    let isCurrent = true
    const cached = memoryTickerIndex ?? readSessionTickerIndex()
    if (cached) {
      keepTickerIndex(cached)
      setTickerIndex(cached)
    }

    if (cached?.items.length && hasLoadedIndexOnce && !memoryTickerIndexPromise) return

    setIsLoading(true)
    setLoadError(null)

    void (async () => {
      try {
        const next = await loadTickerIndex()
        if (!isCurrent) return

        if (next) {
          setTickerIndex(next)
          setHasLoadedIndexOnce(next.items.length > 0)
          return
        }

        setHasLoadedIndexOnce(Boolean(cached?.items.length))
      } catch (error) {
        if (!isCurrent) return
        if (!cached) setTickerIndex(null)
        setHasLoadedIndexOnce(Boolean(cached?.items.length))
        setLoadError('The ticker index is unavailable right now.')
        console.warn('[TickerSearchCombobox] ticker index unavailable; autocomplete suggestions may be limited.', {
          message: error instanceof Error ? error.message : 'Unknown ticker index error',
        })
      } finally {
        if (isCurrent) setIsLoading(false)
      }
    })()

    return () => {
      isCurrent = false
    }
  }, [hasLoadedIndexOnce, loadAttemptToken])

  useEffect(() => {
    setHighlightedIndex(-1)
  }, [normalizedSearch])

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

  const featuredBase = useMemo(() => {
    if (tickerIndex) return getFeaturedTickerIndexResults(tickerIndex.items, 8)
    return []
  }, [tickerIndex])

  const tickerIndexBySymbol = useMemo(() => {
    const items = new Map<string, TickerSearchResult>()
    for (const item of tickerIndex?.items ?? []) {
      items.set(item.symbol, tickerIndexItemToSearchResult(item))
    }
    return items
  }, [tickerIndex])

  const resultSuggestions = useMemo<DisplayItem[]>(() => {
    if (!tickerIndex || !normalizedSearch) return []
    return filterTickerIndexItems(tickerIndex.items, normalizedSearch, 8).map((item) => ({
      ...item,
      displaySource: 'result' as const,
    }))
  }, [normalizedSearch, tickerIndex])

  // A settled query, not a keystroke. The index is already in memory, so this
  // is the only network call the autocomplete makes while suggesting, and it
  // carries telemetry only — never a lookup, enrichment, or per-symbol fetch.
  useEffect(() => {
    const query = normalizedSearch
    if (query.length < 2) return

    const timer = setTimeout(() => {
      trackEvent('search_query', {
        query: query.slice(0, 32),
        query_length: query.length,
        result_count: resultSuggestions.length,
        has_results: resultSuggestions.length > 0,
        variant,
      })
    }, 900)

    return () => clearTimeout(timer)
  }, [normalizedSearch, resultSuggestions.length, variant])

  const recentSuggestions = useMemo<DisplayItem[]>(() => {
    return recentTickers.flatMap((symbol) => {
      const match = tickerIndexBySymbol.get(symbol)
      if (!match) return []
      return [{
        ...match,
        displaySource: 'recent',
      }]
    })
  }, [recentTickers, tickerIndexBySymbol])

  const featuredSuggestions = useMemo<DisplayItem[]>(() => {
    const recentSet = new Set(recentTickers)
    return featuredBase
      .filter((item) => !recentSet.has(item.symbol))
      .slice(0, 8)
      .map((item) => ({
        ...item,
        displaySource: 'featured' as const,
      }))
  }, [featuredBase, recentTickers])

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
  // index, not the rows on show, so the column and the panel's width do not come
  // and go while the reader types.
  const withLogos = useMemo(
    () => logos && Boolean(tickerIndex?.items.some((item) => item.logo)),
    [logos, tickerIndex],
  )
  // The ticker column is as wide as the longest ticker on show (Plex Mono at
  // 12px is 7.2px a character, plus the plate's padding and border), so names
  // start right after it and still line up.
  const longestSymbol = useMemo(
    () => selectableItems.reduce((max, item) => Math.max(max, item.symbol.length), 0),
    [selectableItems],
  )
  const shouldShowDropdown = isOpen && (sections.length > 0 || normalizedSearch.length > 0)
  // While the panel stays open the column only grows, so names do not shift
  // left and right with each keystroke; it is measured afresh on each opening.
  const [widestSymbol, setWidestSymbol] = useState(0)
  if (!shouldShowDropdown && widestSymbol !== 0) setWidestSymbol(0)
  else if (shouldShowDropdown && longestSymbol > widestSymbol) setWidestSymbol(longestSymbol)
  const markColumnWidth = Math.max(40, Math.ceil(Math.max(widestSymbol, longestSymbol) * 7.2 + 14))
  const onOpenChangeRef = useRef(onOpenChange)
  useEffect(() => {
    onOpenChangeRef.current = onOpenChange
  }, [onOpenChange])
  useEffect(() => {
    onOpenChangeRef.current?.(shouldShowDropdown)
  }, [shouldShowDropdown])
  const highlightedItem = highlightedIndex >= 0 ? selectableItems[highlightedIndex] : undefined
  const activeDescendantId = highlightedItem
    ? `${listboxId}-option-${highlightedItem.displaySource}-${highlightedItem.symbol}`
    : undefined

  function queueTickerIndexLoad() {
    const cached = memoryTickerIndex ?? tickerIndex ?? readSessionTickerIndex()
    if (cached && cached !== tickerIndex) {
      keepTickerIndex(cached)
      setTickerIndex(cached)
      if (cached.items.length > 0) {
        setHasLoadedIndexOnce(true)
      }
    }

    const hasUsableIndex = Boolean(cached?.items.length)

    if (hasUsableIndex && hasLoadedIndexOnce) return
    if (isLoading) return

    setLoadError(null)
    setLoadAttemptToken((value) => value + 1)
  }

  function pushRecentTicker(ticker: string) {
    const symbol = ticker.trim().toUpperCase()
    if (!symbol) return

    setRecentTickers((prev) => {
      const next = [symbol, ...prev.filter((value) => value !== symbol)].slice(0, 6)
      try {
        window.localStorage.setItem(RECENT_TICKERS_STORAGE_KEY, JSON.stringify(next))
      } catch {
        // Ignore storage errors.
      }
      return next
    })
  }

  function handleSearchChange(nextValue: string) {
    setSearch(nextValue)
    setIsOpen(true)

    if (nextValue.trim().length > 0) {
      queueTickerIndexLoad()
    }
  }

  function navigateToTicker(tickerRaw: string, source = 'suggestion') {
    const symbol = tickerRaw.trim().toUpperCase()
    if (!symbol) return
    trackEvent('search_result_select', {
      ticker: symbol,
      source,
      variant,
      query_length: search.trim().length,
      result_count: resultSuggestions.length,
    })
    pushRecentTicker(symbol)
    setSearch(symbol)
    setIsOpen(false)
    setHighlightedIndex(-1)
    if (onPickTicker) {
      onPickTicker(symbol)
      return
    }
    // From the homepage, the flight into the ticker page starts now, while
    // the page loads (lib/universe-flight).
    flyToTicker(symbol)
    const route = routeForTicker(symbol)
    const target = readablePath(route)
    if (target === readablePath(pathname)) runtime.scrollTo(0, { smooth: false })
    else openAtTopRef.current = target
    router.push(route)
  }

  function submitSearch() {
    const firstResult = resultSuggestions[0]
    if (firstResult) {
      navigateToTicker(firstResult.symbol, 'submit')
      return
    }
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
      setHighlightedIndex((prev) => (prev + 1) % selectableItems.length)
      return
    }

    if (event.key === 'ArrowUp') {
      if (!selectableItems.length) return
      event.preventDefault()
      setIsOpen(true)
      setHighlightedIndex((prev) => (prev <= 0 ? selectableItems.length - 1 : prev - 1))
      return
    }

    if (event.key === 'Escape') {
      setIsOpen(false)
      setHighlightedIndex(-1)
      return
    }

    if (event.key === 'Enter') {
      event.preventDefault()
      if (isOpen && highlightedIndex >= 0 && highlightedIndex < selectableItems.length) {
        const selected = selectableItems[highlightedIndex]
        if (selected) navigateToTicker(selected.symbol)
        return
      }

      submitSearch()
    }
  }

  function renderSuggestion(item: DisplayItem, index: number) {
    const labelText = sourceLabel(item)
    const subLabelText = rightSubLabel(item)
    const siblingListings = tickerEntitySiblingListings(item)
    const otherListings = siblingListings?.filter((symbol) => symbol !== item.symbol) ?? []
    const displayName = tickerEntityDisplayName(item)
    const mark = tickerMark(item.symbol, item.exchange)
    const optionId = `${listboxId}-option-${item.displaySource}-${item.symbol}`
    const recent = item.displaySource === 'recent'
    return (
      <li key={`${item.displaySource}-${item.symbol}`} role="presentation">
        <button
          id={optionId}
          type="button"
          role="option"
          tabIndex={-1}
          aria-selected={index === highlightedIndex}
          data-highlighted={index === highlightedIndex ? 'true' : undefined}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => navigateToTicker(item.symbol)}
          className={cn(
            'ticker-search__option state-interactive grid w-full cursor-pointer items-center rounded-md border text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/45 focus-visible:ring-inset',
            index === highlightedIndex ? 'bg-surface-hover' : 'hover:bg-surface-elevated'
          )}
        >
          {/* The ticker as listed: its local code, the venue suffix dimmed. */}
          {/* Screen readers hear the symbol whole ("NOVO-B.CO"); the plate splits it for the eye. */}
          <span className="sr-only">{item.symbol}</span>
          {withLogos ? <TickerLogo key={item.logo ?? 'none'} src={item.logo} /> : null}
          <span
            className="ticker-search__mark numeric-tabular"
            aria-hidden="true"
            data-numeric-code={/^\d/.test(mark.code) ? '' : undefined}
          >
            <span className="ticker-search__mark-code">{mark.code}</span>
            {mark.suffix ? <span className="ticker-search__mark-suffix">{mark.suffix}</span> : null}
          </span>
          <span className="ticker-search__option-content min-w-0">
            <span className="ticker-search__name block min-w-0 truncate" title={displayName}>
              {displayName}
            </span>
            {mark.venue || recent || otherListings.length ? (
              <span className="ticker-search__meta">
                {mark.venue ? <span className="ticker-search__venue">{mark.venue}</span> : null}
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
          {labelText || subLabelText ? (
            <span className="ticker-search__trail flex shrink-0 items-center gap-2 text-right">
              {labelText ? (
                <span className={cn('ticker-search__status-chip rounded-md border px-1.5 py-0.5 text-micro', sourceChipClass(item))}>
                  {labelText}
                </span>
              ) : null}
              {subLabelText ? <span className="ticker-search__exchange text-micro text-content-muted">{subLabelText}</span> : null}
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
          queueTickerIndexLoad()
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
          onClick={submitSearch}
          className={cn(buttonClass({ variant: 'primary', size: 'sm' }), 'absolute right-1.5 top-1.5 h-8')}
        >
          {submitLabel}
        </button>
      ) : null}

      {isLoading ? (
        <div
          className={cn(
            'pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-content-muted',
            submitLabel ? 'right-16' : ''
          )}
        >
          <Loader2 className="h-4 w-4 animate-spin" />
        </div>
      ) : null}

      <div
        id={listboxId}
        className={cn('absolute left-0 right-0 top-full z-50 overflow-hidden', panelClassName)}
        role="listbox"
        aria-label="Ticker suggestions"
        aria-busy={isLoading}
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
              ['--ticker-mark-width' as string]: `${markColumnWidth}px`,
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

            {isLoading && normalizedSearch.length > 0 ? (
              <div role="status" className="flex items-center gap-2 border-t border-border/70 px-4 py-4 text-body-sm text-content-secondary">
                <Loader2 className="h-4 w-4 animate-spin text-brand-spark" aria-hidden="true" />
                Loading indexed tickers…
              </div>
            ) : null}

            {!isLoading && loadError && normalizedSearch.length > 0 && resultSuggestions.length === 0 ? (
              <div className="border-t border-border/70 px-4 py-4">
                <div className="text-body-sm text-content-primary">Ticker search is unavailable.</div>
                <div className="mt-1 text-caption text-content-muted">{loadError} Try again in a moment.</div>
              </div>
            ) : null}

            {!isLoading && !loadError && normalizedSearch.length > 0 && resultSuggestions.length === 0 ? (
              <div className="border-t border-border/70 px-4 py-4">
                <div className="text-body-sm text-content-primary">No exact match found.</div>
                <div className="mt-1 text-caption text-content-muted">
                  Try a symbol, company name, or exchange from the indexed universe.
                </div>
              </div>
            ) : null}
          </div>
      </div>
    </div>
  )
}
