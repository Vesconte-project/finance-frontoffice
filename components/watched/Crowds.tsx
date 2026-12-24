import { useCallback, useMemo, type CSSProperties, type ReactNode, type Ref } from 'react'
import type { Tone } from '@/components/companies/draw-cloud'
import { hue } from '@/components/companies/FigureTile'
import { useAheadTone } from '@/components/companies/OpenCompany'
import { useDrawing } from '@/components/companies/shared'
import type { Size } from '@/components/companies/useSize'
import LoadingPulse from '@/components/ui/LoadingPulse'
import type { Catalogue } from '@/lib/companies/catalogue'
import { axisLabels, type Cloud } from '@/lib/companies/cloud'
import type { Company } from '@/lib/companies/contract'
import { writeFigure } from '@/lib/companies/format'
import { isFlat, ownDots, ownRadius, ringRadius } from '@/lib/watched/columns'
import type { ListOrder, WatchedCompany } from '@/lib/watched/order'
import { stemLabels } from '@/lib/watched/scale'
import type { WatchView } from '@/lib/watched/view'
import { crowdAloud, LOADING, PRICE_YEAR, sideOf } from '@/lib/watched/words'
import type { WatchState } from './board'
import type { Column } from './columns'
import OwnCloud, { usePointing } from './OwnCloud'
import { crowdPaint } from './shared'
import { Keys } from './WatchLead'
import styles from './List.module.css'

/** One crowd over each column, as wide as the column: the rows under it are on the same scale. */
export default function Crowds({ ref, state, view, columns, height, places, size, catalogue, children }: {
  /** The crowds, for the columns to be measured. */
  ref: Ref<HTMLDivElement>
  state: WatchState
  view: WatchView
  columns: readonly Column[] | null
  height: number
  places: readonly number[]
  size: Size
  catalogue: Catalogue | null
  children: ReactNode
}) {
  const { figures, companies } = view
  return (
    <div className={styles.crowds} style={{ '--cloud': `${height}px` } as CSSProperties}>
      <div className={styles.band}>
        {size === 'phone' ? null : (
          <>
            <Keys alone={companies.length === 1} size={size} middle />
            <p className={styles.bandPrice} aria-hidden="true">{PRICE_YEAR}</p>
          </>
        )}
        <div ref={ref} className={styles.parts}>
          {figures.map((figure, index) => (
            <div key={figure.key} className={styles.crowd} style={hue(figure)} data-crowd={figure.key}>
              {catalogue && columns ? (
                <Crowd
                  column={columns[index]!}
                  companies={companies}
                  places={places}
                  rises={!state.touched}
                  order={view.order}
                  ranking={state.ranking}
                  isFlat={isFlat(size, figures.length)}
                  size={size}
                />
              ) : <span className={styles.room} />}
            </div>
          ))}
        </div>
        {catalogue ? null : <span className={styles.pulse}><LoadingPulse label={LOADING} /></span>}
      </div>
      {children}
    </div>
  )
}

type CrowdProps = {
  column: Column
  companies: readonly WatchedCompany[]
  places: readonly number[]
  rises: boolean
  order: ListOrder
  ranking: WatchState['ranking']
  isFlat: boolean
  size: Size
}

/** With one company on the list the crowd says which companies it is ahead of. */
function Crowd(props: CrowdProps) {
  const only = props.companies.length === 1 ? props.companies[0]!.company : null
  return only ? <CrowdOfOne {...props} only={only} /> : <CrowdOfMany {...props} />
}

function CrowdOfOne({ only, ...props }: CrowdProps & { only: Company }) {
  const { ink } = useDrawing()
  const { key, slot } = props.column
  return <CrowdPlot {...props} tone={useAheadTone(only, key, slot, sideOf(key, props.order, props.ranking))} colour={ink.accent} />
}

function CrowdOfMany(props: CrowdProps) {
  const { ink } = useDrawing()
  const { slot } = props.column
  const tone = useMemo(() => {
    const paint = crowdPaint(ink, slot)
    return () => paint
  }, [ink, slot])
  return <CrowdPlot {...props} tone={tone} colour={ink.figure[slot]} />
}

function CrowdPlot({ column: { key, width, stem, nudge }, companies, places, rises, isFlat, size, tone, colour }: CrowdProps & { tone: Tone; colour: string }) {
  const { catalogue } = useDrawing()
  const pointing = usePointing(key, { registers: true })
  const alone = companies.length === 1
  const dots = useMemo(() => ownDots(places, width, alone), [alone, places, width])
  const middle = catalogue.middle(key)
  const labelsOf = useCallback((cloud: Cloud, room: number, character: number) => (
    middle === null
      ? axisLabels(cloud.ticks, room, character)
      : stemLabels(cloud.ticks, { x: cloud.xOf(middle), text: writeFigure(key, middle) }, room, character)
  ), [key, middle])
  const ring = ringRadius(width)
  return (
    <div {...pointing.handlers}>
      <OwnCloud
        figure={key}
        pointing={pointing}
        dots={dots}
        radius={ownRadius(width, places.length)}
        alone={alone}
        colour={colour}
        tone={tone}
        rises={rises}
        scale={size === 'phone' ? 'small' : 'large'}
        labelsOf={labelsOf}
      >
        {middle === null ? null : (
          <>
            <i className={styles.ring} style={{ left: stem + nudge, '--ring': `${ring}px` } as CSSProperties} />
            <svg className={styles.fall} data-flat={isFlat ? '' : undefined} style={{ left: nudge, '--ring': `${ring}px` } as CSSProperties}>
              <line x1={stem} x2={stem} y1="0" y2="100%" />
            </svg>
          </>
        )}
      </OwnCloud>
      <p className="sr-only">{crowdAloud(catalogue, key, companies)}</p>
    </div>
  )
}
