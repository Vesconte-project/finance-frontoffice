'use client'

import { useEffect, useId, useRef, useState, type Ref } from 'react'
import { buttonClass } from '@/components/ui/Button'
import PromptPanel from '@/components/ui/PromptPanel'
import { isListing } from '@/lib/ticker-search'
import { askListings } from '@/lib/search/ask'
import { useSearch } from '@/lib/search/use-search'
import { MOST, type SearchAnswer } from '@/lib/search/question'
import { stateCopy, type StateId } from '@/lib/state-copy'
import { cn } from '@/lib/utils'

/** Most stocks one thesis takes. */
export const MAX_STOCKS = 100

type StockPickerProps = {
  value: readonly string[]
  onChange: (next: string[]) => void
  /** The search field, so the composer can bring the reader back to it. */
  inputRef?: Ref<HTMLInputElement>
  /** Called by the empty state's action: the composer focuses the search field. */
  onAddRequest?: () => void
  /** The most stocks this universe takes (one stock: 1); defaults to `MAX_STOCKS`. */
  max?: number
  /** Phone (FV-35 length): chosen chips open before "Show N more"; defaults to `PHONE_OPEN_CHIPS`. */
  phoneOpenChips?: number
  /** The field's name; defaults to "One stock" or "My list". */
  label?: string
  /** With nothing chosen, these words replace the no-stocks panel's (the benchmark ticker); null draws nothing there. */
  emptyCopy?: StateId | null
}

const listingsIn = (answer: SearchAnswer | null) => (answer?.matches ?? []).flatMap(({ item }) => (isListing(item) ? [item] : []))

/**
 * Choose the stocks a thesis is about. Suggestions come from the search of the
 * site, over companies and funds alone: a model runs on nothing else.
 */
export default function StockPicker({ value, onChange, inputRef, onAddRequest, max = MAX_STOCKS, phoneOpenChips = PHONE_OPEN_CHIPS, label, emptyCopy }: StockPickerProps) {
  const [query, setQuery] = useState('')
  const [pasted, setPasted] = useState('')
  /** Pasted symbols the index does not list: kept in view, never added (Composer2 "Pasted, not added"). */
  const [notAdded, setNotAdded] = useState<readonly string[]>([])
  const inputId = useId()
  const pasteId = useId()
  const listId = useId()
  const countId = useId()

  const { answer, shown, loading, failed, pausedFor, retry, settle } = useSearch({ words: query, among: 'listings', on: true })
  // How many there are, from the first answer on.
  const [count, setCount] = useState<number | null>(null)
  if (answer && answer.count !== count) setCount(answer.count)
  const submission = useRef(0)

  const results = query.trim() ? listingsIn(shown).filter((r) => !value.includes(r.symbol)) : []

  const full = value.length >= max
  // An answer can arrive after the reader has taken a stock out.
  const chosen = useRef(value)
  useEffect(() => { chosen.current = value }, [value])

  function add(symbol: string) {
    if (chosen.current.includes(symbol) || chosen.current.length >= max) return
    onChange([...chosen.current, symbol])
    setQuery('')
    submission.current += 1
  }

  const [adding, setAdding] = useState<'asking' | 'failed' | null>(null)

  /** Paste tickers: all asked for at once, and matched by their own symbol; unknown ones stay listed, not added. */
  async function addPasted() {
    const words = [...new Set(pasted.toUpperCase().split(/[\s,;]+/).filter(Boolean))].slice(0, MOST.symbols)
    if (words.length === 0 || adding === 'asking') return
    setAdding('asking')
    try {
      const rows = await askListings(words.filter((w) => w.length <= 15)), known = (w: string) => rows[w]?.symbol === w
      const now = chosen.current, room = Math.max(0, max - now.length)
      const fresh = words.filter((w) => known(w) && !now.includes(w)).slice(0, room)
      if (fresh.length > 0) onChange([...now, ...fresh])
      setNotAdded(words.filter((w) => !known(w)))
      setPasted('')
      setAdding(null)
    } catch {
      setAdding('failed')
    }
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key !== 'Enter') return
    event.preventDefault()
    void addFirst()
  }

  async function addFirst() {
    if (!query.trim()) return
    const turn = ++submission.current
    const first = listingsIn(answer ?? await settle()).find((r) => !value.includes(r.symbol))
    if (first && turn === submission.current) add(first.symbol)
  }

  if (failed && count === null) {
    const copy = stateCopy('lab.composer.stocks.failed')
    return (
      <div className="space-y-3">
        {value.length > 0 ? <Chosen value={value} onChange={onChange} countId={countId} phoneOpen={phoneOpenChips} /> : null}
        <PromptPanel
          surface={copy.surface}
          status={copy.status}
          statusLabel={copy.statusLabel}
          title={copy.title}
          description={copy.description}
          actions={<button type="button" onClick={retry} className={buttonClass({ size: 'sm' })}>{copy.primary}</button>}
        />
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={inputId} className="block text-card-title text-content-primary">{label ?? (max === 1 ? 'One stock' : 'My list')}</label>
        <span id={countId} className="font-mono text-label-sm tabular-nums text-content-muted" data-stock-count="">
          {value.length} of {max}
        </span>
      </div>
      <div className={cn('grid gap-2', max > 1 && 'sm:grid-cols-2')}>
      <input
        ref={inputRef}
        id={inputId}
        type="search"
        value={query}
        onChange={(event) => { submission.current += 1; setQuery(event.target.value) }}
        onKeyDown={onKeyDown}
        disabled={count === null || full}
        aria-busy={loading}
        aria-describedby={countId}
        autoComplete="off"
        placeholder={count !== null ? `Search ${count} symbols` : 'Ticker or company'}
        aria-label={label ? `Search ${label.toLowerCase()}` : 'Add a stock'}
        aria-controls={listId}
        className="h-11 w-full rounded-md border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-body-sm text-content-primary focus-visible:outline-2 focus-visible:outline-[var(--accent)] disabled:opacity-60"
      />
      {max > 1 ? (
        <form
          className="flex min-w-0 gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            void addPasted()
          }}
        >
          <label htmlFor={pasteId} className="sr-only">Paste tickers</label>
          <input
            id={pasteId}
            value={pasted}
            onChange={(event) => setPasted(event.target.value)}
            onPaste={(event) => {
              const text = event.clipboardData.getData('text')
              if (!text) return
              event.preventDefault()
              setPasted(text)
            }}
            disabled={count === null || full || adding === 'asking'}
            autoComplete="off"
            placeholder="Paste tickers"
            className="h-11 min-w-0 flex-1 rounded-md border border-[var(--line)] bg-[var(--surface)] px-3 font-mono text-body-sm text-content-primary focus-visible:outline-2 focus-visible:outline-[var(--accent)] disabled:opacity-60"
            data-paste-tickers=""
          />
          {pasted.trim() ? <button type="submit" className={buttonClass({ variant: 'secondary', size: 'md' })}>Add</button> : null}
        </form>
      ) : null}
      </div>
      {failed || pausedFor !== null || adding === 'failed' ? (
        <p role="status" className="flex flex-wrap items-center gap-2 text-caption text-content-primary" data-stock-search-problem="">
          <span>{pausedFor !== null ? `That was a lot of searches in a short time. Search continues by itself in ${pausedFor === 1 ? '1 second' : `${pausedFor} seconds`}.` : 'Search isn’t working right now.'}</span>
          {pausedFor === null ? <button type="button" onClick={failed ? retry : () => void addPasted()} className={buttonClass({ variant: 'secondary', size: 'sm' })}>Try again</button> : null}
        </p>
      ) : null}
      {notAdded.length > 0 ? (
        <p className="flex flex-wrap items-baseline justify-between gap-2 rounded-md border border-dashed border-[var(--line-strong)] px-3 py-2 font-mono text-caption text-content-primary" data-pasted-not-added="">
          <span>{notAdded.join(' ')}</span>
          <span className="text-content-muted">Pasted, not added</span>
        </p>
      ) : null}
      <ul id={listId} aria-label="Suggestions" className="grid gap-1 sm:grid-cols-2">
        {results.map((r) => (
          <li key={r.symbol} className="min-w-0">
            <button
              type="button"
              onClick={() => add(r.symbol)}
              className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-md border border-[var(--line)] px-3 text-left hover:border-[var(--line-strong)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
            >
              <span className="font-mono text-sm text-content-primary">{r.symbol}</span>
              <span className="min-w-0 truncate text-caption text-content-muted">{r.name}</span>
            </button>
          </li>
        ))}
      </ul>
      {value.length > 0 ? (
        <Chosen value={value} onChange={onChange} countId={countId} phoneOpen={phoneOpenChips} />
      ) : emptyCopy === null ? null : (
        <NoStocks onAdd={onAddRequest} copyId={emptyCopy ?? (max === 1 ? 'lab.composer.no-stock' : 'lab.composer.no-stocks')} />
      )}
    </div>
  )
}

function NoStocks({ onAdd, copyId }: { onAdd?: () => void; copyId: StateId }) {
  const copy = stateCopy(copyId)
  return (
    <PromptPanel
      surface={copy.surface}
      status={copy.status}
      statusLabel={copy.statusLabel}
      title={copy.title}
      titleId="composer-no-stocks"
      description={copy.description}
      actions={<button type="button" onClick={onAdd} className={buttonClass({ variant: 'secondary', size: 'sm' })}>{copy.primary}</button>}
    />
  )
}

/** Phone (FV-35 length): about two rows of chips stay open; the rest sit behind "Show N more". */
const PHONE_OPEN_CHIPS = 6

function Chosen({ value, onChange, countId, phoneOpen }: { value: readonly string[]; onChange: (next: string[]) => void; countId: string; phoneOpen: number }) {
  const [more, setMore] = useState(false)
  const listId = useId()
  const folded = Math.max(0, value.length - phoneOpen)
  function remove(symbol: string, at: number) {
    onChange(value.filter((v) => v !== symbol))
    // Keep focus in the list: the chip that takes this one's place, or the one before it.
    requestAnimationFrame(() => {
      const buttons = document.querySelectorAll<HTMLButtonElement>('[data-chosen-stock] button')
      const next = buttons[Math.min(at, buttons.length - 1)]
      if (next) next.focus()
      else document.querySelector<HTMLInputElement>(`input[aria-describedby="${countId}"]`)?.focus()
    })
  }
  return (
    <div className="space-y-2">
      <ul id={listId} className="flex flex-wrap gap-2" aria-label="Chosen stocks" aria-describedby={countId}>
        {value.map((symbol, at) => (
          <li key={symbol} data-chosen-stock="" className={cn('inline-flex h-9 items-center rounded-md border border-[var(--line-strong)] bg-[var(--surface)] pl-3 font-mono text-sm text-content-primary', at >= phoneOpen && !more && 'max-md:hidden')}>
            {symbol}
            <button
              type="button"
              aria-label={`Remove ${symbol}`}
              onClick={() => remove(symbol, at)}
              className="flex h-9 w-9 cursor-pointer items-center justify-center text-content-muted hover:text-content-primary focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
            >
              <span aria-hidden="true">×</span>
            </button>
          </li>
        ))}
      </ul>
      {folded > 0 ? (
        <button
          type="button"
          aria-expanded={more}
          aria-controls={listId}
          onClick={() => setMore((m) => !m)}
          data-phone-more=""
          className="flex min-h-11 w-full cursor-pointer items-center justify-center rounded-md border border-[var(--line)] text-sm text-content-primary hover:border-[var(--line-strong)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] md:hidden"
        >
          {more ? 'Show fewer' : `Show ${folded} more`}
        </button>
      ) : null}
      {value.length > 1 ? (
        <button
          type="button"
          onClick={() => {
            onChange([])
            requestAnimationFrame(() => document.querySelector<HTMLInputElement>(`input[aria-describedby="${countId}"]`)?.focus())
          }}
          className={cn(buttonClass({ variant: 'ghost', size: 'sm' }), 'px-0')}
        >
          Remove all
        </button>
      ) : null}
    </div>
  )
}
