import { useMemo, type CSSProperties } from 'react'
import MissingValue from '@/components/ui/MissingValue'
import { FigureFace, hue } from '@/components/companies/FigureTile'
import { useDrawing } from '@/components/companies/shared'
import type { Size } from '@/components/companies/useSize'
import figuresOf from '@/components/companies/Figures.module.css'
import { MOST_FIGURES } from '@/lib/companies/choice'
import { valueOf, type Company, type FigureKey } from '@/lib/companies/contract'
import { FIGURE_WORDS, MISSING_WORD, provenance, whyMissing } from '@/lib/companies/figures'
import { writeFigure } from '@/lib/companies/format'
import { FIVE_AT_MOST } from '@/lib/companies/words'
import { LONE_ROOM } from '@/lib/watched/columns'
import type { WatchedFigure } from '@/lib/watched/figures'
import type { WatchedCompany } from '@/lib/watched/order'
import type { WatchView } from '@/lib/watched/view'
import { crowdAloud } from '@/lib/watched/words'
import type { WatchState } from './board'
import OwnCloud, { usePointing } from './OwnCloud'
import { quietPaint, railPaint, useWatch } from './shared'
import styles from './Watchlist.module.css'

/**
 * Every figure the reader can show, each with the reader's companies in its cloud. Once one is
 * shown, on a computer, only the names of the ones that are left; below that they fold away.
 */
export default function Rail({ view, state, size, places }: { view: WatchView; state: WatchState; size: Size; places: readonly number[] }) {
  const { catalogue } = useDrawing()
  const { figures, companies } = view
  const names = figures.length > 0 && size === 'desk'
  const isFull = figures.length === MOST_FIGURES
  if (size !== 'desk' && !state.panel && (figures.length > 0 || size === 'phone')) return null
  const shown = names ? catalogue.keys.filter((key) => !figures.some((figure) => figure.key === key)) : catalogue.keys
  if (names && isFull) return shown.length > 0 ? <p className={figuresOf.most}>{FIVE_AT_MOST}</p> : null
  return (
    <div
      id="watchlist-figures"
      className={`${figuresOf.rail} ${styles.rail}`}
      style={{ '--figures': catalogue.keys.length, '--per-line': Math.ceil(catalogue.keys.length / 2) } as CSSProperties}
      role="group"
      aria-label="Figures"
      data-names={names ? '' : undefined}
    >
      {shown.map((key) => (
        <Tile
          key={key}
          figure={key}
          chosen={figures.find((figure) => figure.key === key)}
          isFull={isFull}
          companies={companies}
          places={places}
          size={size}
          rises={!state.touched || size !== 'desk'}
          alone={figures.length === 0 && companies.length === 1 && size !== 'phone' ? companies[0]!.company : null}
        />
      ))}
    </div>
  )
}

function Tile({ figure: key, chosen, isFull, companies, places, size, rises, alone }: {
  figure: FigureKey
  chosen: WatchedFigure | undefined
  isFull: boolean
  companies: readonly WatchedCompany[]
  places: readonly number[]
  size: Size
  rises: boolean
  /** The only company of the list: its value stands under each cloud. */
  alone: Company | null
}) {
  const { catalogue, ink } = useDrawing()
  const { actions } = useWatch()
  const pointing = usePointing(key, { registers: !chosen })
  const radius = size === 'phone' ? 2.5 : 3
  const dots = useMemo(() => ({ places, room: places.length === 1 ? LONE_ROOM : radius, middle: null }), [places, radius])
  const slot = chosen?.slot
  const tone = useMemo(() => {
    const paint = slot ? railPaint(ink, slot) : quietPaint(ink)
    return () => paint
  }, [ink, slot])
  return (
    <div
      className={figuresOf.figure}
      style={hue(chosen)}
      data-figure={key}
      data-place="rail"
      data-chosen={chosen ? '' : undefined}
      data-full={isFull && !chosen ? '' : undefined}
      {...pointing.handlers}
    >
      <FigureFace
        figure={key}
        verb="Show"
        chosen={chosen !== undefined}
        full={isFull && !chosen}
        onChoose={actions.choose}
        onRemove={actions.remove}
        value={alone ? <Value company={alone} figure={key} /> : null}
        source={alone ? <Source company={alone} figure={key} /> : null}
      >
        <OwnCloud
          figure={key}
          pointing={pointing}
          dots={dots}
          radius={radius}
          colour={slot && companies.length > 1 ? ink.figure[slot] : ink.accent}
          tone={tone}
          together={catalogue.keys}
          rises={rises}
          scale={size === 'phone' ? 'small' : 'large'}
        />
      </FigureFace>
      <p className="sr-only">{crowdAloud(catalogue, key, companies)}</p>
    </div>
  )
}

function Value({ company, figure }: { company: Company; figure: FigureKey }) {
  const value = valueOf(company, figure)
  const { name } = FIGURE_WORDS[figure]
  return (
    <span className={styles.value}>
      {value === null ? <MissingValue variant="label" subject={name} reason={MISSING_WORD[company.values[figure]?.reason ?? 'unavailable']} /> : writeFigure(figure, value)}
    </span>
  )
}

function Source({ company, figure }: { company: Company; figure: FigureKey }) {
  const { catalogue } = useDrawing()
  const value = company.values[figure]
  if (!value || value.value === null) return <span className={styles.source}>{whyMissing(figure, value?.reason ?? 'unavailable')}</span>
  const { when, who } = provenance(catalogue.figures.find((one) => one.key === figure)!.period, value)
  return <span className={styles.source}><span>{when}</span><span>{who}</span></span>
}
