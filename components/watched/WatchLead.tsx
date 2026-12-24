import { Minus, Plus } from 'lucide-react'
import Lead from '@/components/companies/Lead'
import { useSignal } from '@/components/companies/signal'
import type { Size } from '@/components/companies/useSize'
import companies from '@/components/companies/Companies.module.css'
import type { Catalogue } from '@/lib/companies/catalogue'
import { MOST_FIGURES } from '@/lib/companies/choice'
import { figureSentence } from '@/lib/companies/figures'
import { countCompanies, FIVE_AT_MOST } from '@/lib/companies/words'
import { formatFullDay } from '@/lib/format-date'
import { cn } from '@/lib/utils'
import { CHOOSE_FIGURES, EVERY_COMPANY, KEYS_PHONE, LEDE, MIDDLE_VALUE, TITLE, USE_RANKING, YOUR_COMPANIES, YOUR_COMPANY } from '@/lib/watched/words'
import type { WatchState } from './board'
import { useWatch, type FiguresHere } from './shared'
import styles from './Watchlist.module.css'

/** The page's name, how many companies, and what to do or know now. `chosen` is how many figures stand over the list. */
export default function WatchLead({ state, chosen, catalogue, size, read }: { state: WatchState; chosen: number; catalogue: Catalogue | null; size: Size; read: FiguresHere }) {
  const count = state.saved.length
  return (
    <Lead title={TITLE} beside={<Count count={count} size={size} />} tools={<Tools state={state} chosen={chosen} catalogue={catalogue} size={size} read={read} />}>
      {read === 'failed' ? null : <Lede chosen={chosen} count={count} panel={state.panel} size={size} />}
    </Lead>
  )
}

const Count = ({ count, size }: { count: number; size: Size }) => (
  <span className={styles.count}>{size === 'phone' ? <>{count}<span className="sr-only"> {count === 1 ? 'company' : 'companies'}</span></> : countCompanies(count)}</span>
)

function Lede({ chosen, count, panel, size }: { chosen: number; count: number; panel: boolean; size: Size }) {
  const { explained } = useWatch()
  const figure = useSignal(explained)
  if (chosen === 0) return size === 'phone' ? null : <>{LEDE}<Keys alone={count === 1} size={size} /></>
  if (size !== 'desk') return panel && chosen === MOST_FIGURES ? FIVE_AT_MOST : null
  return figure ? figureSentence(figure) : null
}

/** What a dot and a ring are, said once. */
export function Keys({ alone, size, middle = false }: { alone: boolean; size: Size; middle?: boolean }) {
  const isPhone = size === 'phone'
  return (
    <span className={styles.keys} data-keys="">
      <span><i data-own="" aria-hidden="true" />{isPhone ? KEYS_PHONE.own : alone ? YOUR_COMPANY : YOUR_COMPANIES}</span>
      <span><i data-every="" aria-hidden="true" />{isPhone ? KEYS_PHONE.every : EVERY_COMPANY}</span>
      {middle ? <span><i data-middle="" aria-hidden="true" />{MIDDLE_VALUE}</span> : null}
    </span>
  )
}

function Tools({ state: { undone, ranking, panel }, chosen, catalogue, size, read }: { state: WatchState; chosen: number; catalogue: Catalogue | null; size: Size; read: FiguresHere }) {
  const { actions } = useWatch()
  const isFolded = size !== 'desk' && !panel
  return (
    <div className={companies.tools}>
      {undone?.what === 'figures' ? <button type="button" className={companies.mainTool} data-at="undo" data-once="" onClick={actions.undo}>Undo</button> : null}
      {chosen > 0 && !(size === 'phone' && isFolded) ? <button type="button" className={companies.tool} onClick={actions.clear}>Clear</button> : null}
      {chosen > 0 && isFolded ? <button type="button" className={companies.mainTool} data-at="edit" onClick={actions.editFigures}>Edit</button> : null}
      {read !== 'failed' && chosen === 0 && ranking ? <button type="button" className={companies.mainTool} data-once="" onClick={actions.useRanking}>{USE_RANKING}</button> : null}
      {/* Its room is there before it, so the buttons stay where they are when it comes. */}
      <span className={cn(companies.date, styles.date)}>{catalogue ? formatFullDay(catalogue.asOf) : null}</span>
    </div>
  )
}

/** On a phone the figures are behind one line. */
export function PanelButton({ chosen, open }: { chosen: number; open: boolean }) {
  const { actions } = useWatch()
  const Sign = open ? Minus : Plus
  return (
    <button type="button" className={styles.panelButton} data-at="panel" aria-expanded={open} aria-controls="watchlist-figures" onClick={actions.togglePanel}>
      <span>{CHOOSE_FIGURES}</span>
      <span>{chosen > 0 ? `${chosen} of ${MOST_FIGURES}` : `up to ${MOST_FIGURES}`}</span>
      <i aria-hidden="true"><Sign /></i>
    </button>
  )
}
