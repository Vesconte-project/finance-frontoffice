'use client'

import type { ReactNode } from 'react'
import type { AccountPageProps } from '@/lib/account/model'
import { keyGoesOn } from '@/lib/assistant/openrouter'
import Ai, { AiBeingBuilt } from './Ai'
import Appearance from './Appearance'
import Contents from './Contents'
import Data, { DataWaiting } from './Data'
import HouseSky from './HouseSky'
import Opening, { OpeningWaiting } from './Opening'
import Plan from './Plan'
import Security, { SecurityWaiting } from './Security'
import { PANELS, PANELS_ON_A_PHONE, type PanelKey } from './panels'
import { useNarrow } from './useNarrow'
import { useReach, type Reached } from './useReach'
import styles from './House.module.css'

/** The account as one page on the living sky: the reader, then the five panels of their house. */
export default function HouseAccount({ model, actions, section, base, query = '' }: AccountPageProps) {
  const { reached, follow } = useReach({ section, base, query })
  const order = useNarrow() ? PANELS_ON_A_PHONE : PANELS
  const { ai, plan } = model
  // Nobody can say yet, or it did not load: the words that name everything are the safe ones.
  const lab = plan.status !== 'ready' || plan.value.rows.some(({ key, state }) => key === 'lab' && state !== 'not-open')
  return (
    <div className={styles.stage} data-account-stage="" data-account-version="house">
      <House
        opening={<Opening person={model.person} plan={model.plan} actions={actions} contents={<Contents panels={order} base={base} query={query} follow={follow} />} />}
        order={order}
        course={ai.status === 'ready' ? 'wide' : undefined}
        panels={{
          plan: <Plan key="plan" plan={model.plan} onRetry={actions.retryPlan} reached={reached} className={styles.plan} />,
          appearance: <Appearance key="appearance" reached={reached} className={styles.appearance} />,
          security: <Security key="security" model={model} actions={actions} reached={reached} className={styles.security} />,
          connections: <Ai key="connections" ai={ai} actions={actions} reached={reached} className={styles.connections} />,
          data: <Data key="data" person={model.person} watchlist={model.work.watchlist} deletion={model.deletion} lab={lab} keyGoesOn={ai.status === 'ready' && ai.key.status === 'connected' ? keyGoesOn(ai.key.worksUntil) : null} actions={actions} reached={reached} className={styles.data} />,
        }}
      />
    </div>
  )
}

const NOT_REACHED: Reached = { panel: null, times: 0 }
const nothingToAsk = () => {}

/**
 * The same page before anyone knows who is reading: every panel in its place, at its size. What does
 * not depend on the reader, the theme and what the AI panel is for, is already there and works.
 */
export function HouseWaiting() {
  const order = useNarrow() ? PANELS_ON_A_PHONE : PANELS
  const at = { reached: NOT_REACHED }
  return (
    <div className={styles.stage} data-account-stage="" aria-busy="true">
      <p className="sr-only" role="status">Loading your account</p>
      <House
        opening={<OpeningWaiting />}
        order={order}
        panels={{
          plan: <Plan key="plan" plan={{ status: 'loading' }} onRetry={nothingToAsk} className={styles.plan} {...at} />,
          appearance: <Appearance key="appearance" className={styles.appearance} {...at} />,
          security: <SecurityWaiting key="security" className={styles.security} {...at} />,
          connections: <AiBeingBuilt key="connections" className={styles.connections} {...at} />,
          data: <DataWaiting key="data" className={styles.data} {...at} />,
        }}
      />
    </div>
  )
}

function House({ opening, order, panels, course }: Readonly<{ opening: ReactNode; order: readonly PanelKey[]; panels: Readonly<Record<PanelKey, ReactNode>>; course?: 'wide' }>) {
  return (
    <>
      <HouseSky />
      <div className={styles.house}>
        <h1 className="sr-only">Account</h1>
        {opening}
        <div className={styles.courses} data-panels="" data-course={course}>{order.map((panel) => panels[panel])}</div>
      </div>
    </>
  )
}
