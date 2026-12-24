import type { CSSProperties, ReactNode } from 'react'
import VesconteMark from '@/components/brand/VesconteMark'
import { AccountPrompt, ConnectionAction, JustSaved, KeyDialog, KeyRemove, useRetry } from '@/components/account/parts'
import { BeingBuiltBadge } from '@/components/ui/BeingBuilt'
import Skeleton from '@/components/ui/Skeleton'
import { ACCOUNT_COPY, PROVIDER_NAMES } from '@/lib/account/copy'
import { connectionFacts, keyLabel, keyStatus, keyText } from '@/lib/account/facts'
import type { AccountActions, AccountAi, AiConnection, AiKey, AiProvider } from '@/lib/account/model'
import { stateCopy } from '@/lib/state-copy'
import { cn } from '@/lib/utils'
import Room, { askAgain } from './Room'
import { PANEL_TITLES } from './panels'
import type { Reached } from './useReach'
import rows from './Rows.module.css'
import styles from './Ai.module.css'

const copy = ACCOUNT_COPY.ai
/** The apps the site's own sentence names. */
const APPS = ['Claude', 'ChatGPT', 'Another AI app'] as const
const PROVIDERS = Object.keys(PROVIDER_NAMES) as readonly AiProvider[]

/** `none`: nothing connected yet, dotted. `on`: working, whole. `off`: blocked or refused, broken. */
type Wire = 'none' | 'on' | 'off'
type End = Readonly<{ key: string; wire: Wire; row: ReactNode }>
type Connected = Extract<AccountAi, { status: 'ready' }>
type RoomPlace = Readonly<{ reached: Reached; className?: string }>
type Props = RoomPlace & Readonly<{ ai: AccountAi; actions: AccountActions }>

/**
 * One wire with Vesconte in the middle: the reader's app asks it, and it asks the reader's own
 * provider. Before either exists the wire is dotted, with the names it is for.
 */
export default function Ai({ ai, actions, ...place }: Props) {
  return ai.status === 'being-built' ? <AiBeingBuilt {...place} /> : <AiConnected ai={ai} actions={actions} {...place} />
}

/** What it is for, before anyone can use it. A phone has the wire on one line: it is not what the reader came for. */
export function AiBeingBuilt(place: RoomPlace) {
  return <WireRoom {...place} coming apps={APPS.map(named)} keys={PROVIDERS.map((provider) => named(PROVIDER_NAMES[provider]))} />
}

function AiConnected({ ai, actions, ...place }: RoomPlace & Readonly<{ ai: Connected; actions: AccountActions }>) {
  // One request reads both; each block that did not load says how its own part of the answer went.
  const retryApps = useRetry(ai.connections.status, actions.retryAi, { ready: ACCOUNT_COPY.loaded.apps, failed: stateCopy('account.connections.failed').title })
  const retryKeys = useRetry(ai.keys.status, actions.retryAi, { ready: ACCOUNT_COPY.loaded.keys, failed: stateCopy('account.keys.failed').title })
  const saved = ai.keys.status === 'ready' ? ai.keys.value : []
  return (
    <WireRoom
      {...place}
      apps={appEnds(ai.connections, actions, retryApps)}
      keys={keyEnds(ai.keys, actions, retryKeys)}
      add={saved.length > 0 ? <KeyDialog keys={saved} actions={actions} className={styles.add} /> : null}
    />
  )
}

function WireRoom({ coming = false, apps, keys, add, ...place }: RoomPlace & Readonly<{ coming?: boolean; apps: readonly End[]; keys: readonly End[]; add?: ReactNode }>) {
  return (
    <Room id="connections" title={PANEL_TITLES.connections} coming={coming} aside={coming ? <BeingBuiltBadge /> : null} {...place}>
      <div className={styles.wire} data-ready={coming ? undefined : ''}>
        <div className={styles.ai} data-apps={overall(apps)} data-keys={overall(keys)}>
          <div className={cn(styles.head, styles.appHead)}>
            <h3>{copy.app.title}</h3>
            <p>{copy.app.line}</p>
          </div>
          <Side ends={apps} label={coming ? null : copy.app.title} className={styles.apps} />
          <Strands ends={apps} side="app" />
          <div className={styles.hub} aria-hidden="true">
            {coming ? <span className={styles.from}>AI app</span> : null}
            <span className={styles.reads}>Reads only</span>
            <svg className={styles.arrow} viewBox="0 0 8 12"><path d="M1.5 1.5 6.5 6l-5 4.5" /></svg>
            <span className={styles.symbol}><VesconteMark className={styles.mark} /></span>
            {coming ? <span className={styles.to}>AI provider<svg className={styles.arrow} viewBox="0 0 8 12"><path d="M1.5 1.5 6.5 6l-5 4.5" /></svg></span> : null}
            <span className={styles.asks}>Asks with your key</span>
            <span className={styles.bills}>Bills you</span>
          </div>
          <Strands ends={keys} side="key" />
          <div className={cn(styles.head, styles.keyHead)}>
            <h3>{copy.key.title}</h3>
            <p>{copy.key.line}</p>
            {add}
          </div>
          <Side ends={keys} label={coming ? null : copy.key.title} className={styles.keys} />
        </div>
      </div>
    </Room>
  )
}

/** One stem carries every end on a phone: whole as soon as one of them works. */
const overall = (ends: readonly End[]): Wire => (['on', 'off'] as const).find((wire) => ends.some((end) => end.wire === wire)) ?? 'none'
const named = (name: string): End => ({ key: name, wire: 'none', row: <span className={styles.named}>{name}</span> })
const alone = (key: string, row: ReactNode): readonly End[] => [{ key, wire: 'none', row }]
const waiting = (label: string) => alone('waiting', (
  <>
    <span className={rows.waiting} aria-hidden="true"><Skeleton /><Skeleton /></span>
    <span className="sr-only" role="status">{label}</span>
  </>
))

function appEnds(connections: Connected['connections'], actions: AccountActions, retry: () => void): readonly End[] {
  if (connections.status === 'loading') return waiting('Loading your AI apps')
  if (connections.status === 'failed') return alone('failed', <div className={rows.state}><AccountPrompt id="account.connections.failed" headingLevel="h3" onAction={askAgain('connections', retry)} /></div>)
  if (connections.value.length === 0) return alone('empty', <div className={rows.state}><AccountPrompt id="account.connections.empty" headingLevel="h3" /></div>)
  return connections.value.map((connection) => ({ key: connection.id, wire: connection.status === 'active' ? 'on' : 'off', row: <App connection={connection} actions={actions} /> }))
}

function App({ connection, actions }: { connection: AiConnection; actions: AccountActions }) {
  const facts = connectionFacts(connection)
  return (
    <>
      <div className={rows.words}>
        <span className={rows.code}>{facts.host}</span>
        <span className={rows.note}><span className={connection.status === 'active' ? undefined : rows.waits}>{facts.status}</span><span className={styles.apart}>{copy.app.lastUsed} {facts.lastUsed}</span></span>
      </div>
      <ConnectionAction connection={connection} actions={actions} look="text" />
    </>
  )
}

function keyEnds(keys: Connected['keys'], actions: AccountActions, retry: () => void): readonly End[] {
  if (keys.status === 'loading') return waiting('Loading your API keys')
  if (keys.status === 'failed') return alone('failed', <div className={rows.state}><AccountPrompt id="account.keys.failed" headingLevel="h3" onAction={askAgain('connections', retry)} /></div>)
  if (keys.value.length === 0) {
    return alone('empty', <div className={rows.state}><AccountPrompt id="account.keys.empty" headingLevel="h3" action={<KeyDialog keys={[]} actions={actions} look="primary" size="md" />} /></div>)
  }
  return keys.value.map((key) => ({ key: key.provider, wire: key.status === 'working' ? 'on' : 'off', row: <SavedKey saved={key} keys={keys.value} actions={actions} /> }))
}

function SavedKey({ saved, keys, actions }: { saved: AiKey; keys: readonly AiKey[]; actions: AccountActions }) {
  const { label, line } = keyStatus(saved)
  return (
    <>
      <div className={rows.words}>
        <span className={styles.provider}>
          <span className={rows.name}>{PROVIDER_NAMES[saved.provider]}</span>
          <span className={rows.code} aria-hidden="true">{keyText(saved)}</span>
          <span className="sr-only">{keyLabel(saved)}</span>
        </span>
        <span className={cn(rows.note, saved.status !== 'working' && rows.waits)}><JustSaved topic="key" id={saved.provider}>{line ?? label}</JustSaved></span>
      </div>
      <span className={styles.verbs}>
        <KeyDialog keys={keys} provider={saved.provider} actions={actions} look="text" />
        <KeyRemove aiKey={saved} actions={actions} look="text" />
      </span>
    </>
  )
}

/** One end of the wire: a row for each app or key. Without a label it is a drawing of names the sentences already say. */
function Side({ ends, label, className }: Readonly<{ ends: readonly End[]; label: string | null; className?: string }>) {
  return (
    <ul className={cn(styles.side, className)} aria-label={label ?? undefined} aria-hidden={label === null || undefined}>
      {ends.map(({ key, wire, row }) => (
        <li key={key} className={styles.end} data-wire={wire}>
          <svg className={styles.peel} viewBox="0 0 28 24" aria-hidden="true"><path d="M1 0C1 14 8 23 20 23H28" /></svg>
          <svg className={styles.arrow} viewBox="0 0 8 12" aria-hidden="true"><path d="M1.5 1.5 6.5 6l-5 4.5" /></svg>
          {row}
        </li>
      ))}
    </ul>
  )
}

/** Each end keeps its own strand to Vesconte, as the plan's lines leave their ring. */
function Strands({ ends, side }: Readonly<{ ends: readonly End[]; side: 'app' | 'key' }>) {
  const middle = (ends.length - 1) / 2
  return (
    <span className={styles.strands} data-side={side} style={{ '--ends': ends.length } as CSSProperties} aria-hidden="true">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none">
        {ends.map(({ key, wire }, index) => {
          const far = ((index + 0.5) / ends.length) * 100
          const near = 50 + (index - middle) * (9 / ends.length)
          const path = side === 'app' ? `M0 ${far}C34 ${far} 22 ${near} 52 ${near}H100` : `M0 ${near}H48C78 ${near} 66 ${far} 100 ${far}`
          return <path key={key} d={path} data-wire={wire} />
        })}
      </svg>
    </span>
  )
}
