import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import VesconteMark from '@/components/brand/VesconteMark'
import { AccountPrompt, announce, ConnectionAction, KeyDisconnect, useRetry } from '@/components/account/parts'
import { BeingBuiltBadge } from '@/components/ui/BeingBuilt'
import Skeleton from '@/components/ui/Skeleton'
import { ACCOUNT_COPY } from '@/lib/account/copy'
import { connectionFacts, keyFacts } from '@/lib/account/facts'
import type { AccountActions, AccountAi, AiConnection, Read } from '@/lib/account/model'
import type { ConnectionHere } from '@/lib/assistant/connection'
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

/** `none`: nothing connected yet, dotted. `on`: working, whole. `off`: blocked or ended, broken. */
type Wire = 'none' | 'on' | 'off'
type End = Readonly<{ key: string; wire: Wire; row: ReactNode }>
/** One side of the wire. `coming`: it is not open yet, so its ends are the names it is for. */
type SideOf = Readonly<{ coming: boolean; ends: readonly End[] }>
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
  return <WireRoom {...place} apps={APPS_TO_COME} keys={KEYS_TO_COME} />
}

function AiConnected({ ai, actions, ...place }: RoomPlace & Readonly<{ ai: Connected; actions: AccountActions }>) {
  // A side being built has nothing to ask for.
  const retryApps = useRetry(ai.connections.status === 'being-built' ? 'ready' : ai.connections.status, actions.retryAi, { ready: ACCOUNT_COPY.loaded.apps, failed: stateCopy('account.connections.failed').title })
  const { key } = ai
  return (
    <WireRoom
      {...place}
      apps={ai.connections.status === 'being-built' ? APPS_TO_COME : { coming: false, ends: appEnds(ai.connections, actions, retryApps) }}
      keys={key.status === 'being-built' ? OPENROUTER_TO_COME : { coming: false, ends: [{ key: 'openrouter', wire: KEY_WIRE[key.status], row: <Key connection={key} actions={actions} /> }] }}
      line={ai.preparedTests ? copy.app.lineWithTests : copy.app.line}
      goes={ai.preparedTests ? 'Reads' : 'Reads only'}
      keyLine={copy.key.lines[key.status === 'being-built' || key.status === 'connected' ? key.status : 'connect']}
    />
  )
}

type WireRoomProps = RoomPlace & Readonly<{
  apps: SideOf
  keys: SideOf
  /** What each side is, in a sentence or two. */
  line?: string
  keyLine?: string
  /** What an app does with Vesconte, on the wire. */
  goes?: string
}>

function WireRoom({ apps, keys, line = copy.app.line, keyLine = copy.key.line, goes = 'Reads only', ...place }: WireRoomProps) {
  // With neither side open the whole room is being built; with one, only the other is.
  const coming = apps.coming && keys.coming
  const keyTitle = coming ? copy.key.title : copy.key.open
  const building = (side: SideOf) => side.coming && !coming ? <BeingBuiltBadge /> : null
  return (
    <Room id="connections" title={PANEL_TITLES.connections} coming={coming} aside={coming ? <BeingBuiltBadge /> : null} {...place}>
      <div className={styles.wire} data-ready={coming ? undefined : ''}>
        <div className={styles.ai} data-apps={overall(apps.ends)} data-keys={overall(keys.ends)}>
          <div className={cn(styles.head, styles.appHead)}>
            <h3>{copy.app.title}{building(apps)}</h3>
            <p>{line}</p>
          </div>
          <Side side={apps} label={copy.app.title} className={styles.apps} />
          <Strands ends={apps.ends} side="app" meet={!coming} />
          <div className={styles.hub} aria-hidden="true">
            {coming ? <span className={styles.from}>AI app</span> : null}
            <span className={styles.reads}>{goes}</span>
            <svg className={styles.arrow} viewBox="0 0 8 12"><path d="M1.5 1.5 6.5 6l-5 4.5" /></svg>
            <span className={styles.symbol}><VesconteMark symbol /></span>
            {coming ? <span className={styles.to}>AI provider<svg className={styles.arrow} viewBox="0 0 8 12"><path d="M1.5 1.5 6.5 6l-5 4.5" /></svg></span> : null}
            <span className={styles.asks}>Asks with your key</span>
            <span className={styles.bills}>Bills you</span>
          </div>
          <Strands ends={keys.ends} side="key" />
          <div className={cn(styles.head, styles.keyHead)}>
            <h3>{keyTitle}{building(keys)}</h3>
            <p>{keyLine}</p>
          </div>
          <Side side={keys} label={keyTitle} className={styles.keys} />
        </div>
      </div>
    </Room>
  )
}

/** One stem carries every end on a phone: whole as soon as one of them works. */
const overall = (ends: readonly End[]): Wire => (['on', 'off'] as const).find((wire) => ends.some((end) => end.wire === wire)) ?? 'none'
const named = (name: string): End => ({ key: name, wire: 'none', row: <span className={styles.named}>{name}</span> })
const APPS_TO_COME: SideOf = { coming: true, ends: APPS.map(named) }
const KEYS_TO_COME: SideOf = { coming: true, ends: copy.key.providers.map(named) }
const OPENROUTER_TO_COME: SideOf = { coming: true, ends: [named(copy.key.provider)] }
const alone = (key: string, row: ReactNode): readonly End[] => [{ key, wire: 'none', row }]
const waiting = (label: string) => alone('waiting', (
  <>
    <span className={rows.waiting} aria-hidden="true"><Skeleton /><Skeleton /></span>
    <span className="sr-only" role="status">{label}</span>
  </>
))

/** Broken where it no longer reads, dotted where nobody knows. */
const APP_WIRE: Readonly<Record<AiConnection['status'], Wire>> = { active: 'on', blocked: 'off', expired: 'off', gone: 'off', unconfirmed: 'none' }

function appEnds(connections: Read<readonly AiConnection[]>, actions: AccountActions, retry: () => void): readonly End[] {
  if (connections.status === 'loading') return waiting('Loading your AI apps')
  if (connections.status === 'failed') return alone('failed', <div className={rows.state}><AccountPrompt id="account.connections.failed" headingLevel="h3" onAction={askAgain('connections', retry)} /></div>)
  if (connections.value.length === 0) return alone('empty', <div className={rows.state}><AccountPrompt id="account.connections.empty" headingLevel="h3" /></div>)
  return connections.value.map((connection) => ({ key: connection.id, wire: APP_WIRE[connection.status], row: <App connection={connection} actions={actions} /> }))
}

function App({ connection, actions }: { connection: AiConnection; actions: AccountActions }) {
  const facts = connectionFacts(connection)
  // The dialog said that a press could not be confirmed: when a list tells, that is said too.
  const unknown = useRef(false)
  const { status } = connection
  useEffect(() => {
    if (unknown.current && status !== 'unconfirmed') announce(`${facts.host}: ${facts.status}`)
    unknown.current = status === 'unconfirmed'
  }, [status, facts.host, facts.status])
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

const KEY_WIRE: Readonly<Record<ConnectionHere['status'], Wire>> = { none: 'none', connected: 'on', ended: 'off' }

/** OpenRouter, connected in the assistant: here it is seen and disconnected. The key never comes to this page. */
function Key({ connection, actions }: { connection: ConnectionHere; actions: AccountActions }) {
  const { status, until } = keyFacts(connection)
  return (
    <>
      <div className={rows.words}>
        <span className={rows.name}>{copy.key.provider}</span>
        <span className={rows.note}><span className={connection.status === 'ended' ? rows.waits : undefined}>{status}</span>{until ? <span className={styles.apart}>{until}</span> : null}</span>
      </div>
      <KeyDisconnect connection={connection} actions={actions} look="text" />
    </>
  )
}

/** One end of the wire: a row for each app, or the key. Before it is open it is a drawing of names the sentences already say. */
function Side({ side: { ends, coming }, label, className }: Readonly<{ side: SideOf; label: string; className?: string }>) {
  return (
    <ul className={cn(styles.side, className)} data-coming={coming || undefined} aria-label={coming ? undefined : label} aria-hidden={coming || undefined}>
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

/** Each end keeps its own strand to Vesconte, as the plan's lines leave their ring; those that `meet` are one under the arrowhead. */
function Strands({ ends, side, meet = false }: Readonly<{ ends: readonly End[]; side: 'app' | 'key'; meet?: boolean }>) {
  const middle = (ends.length - 1) / 2
  return (
    <span className={styles.strands} data-side={side} style={{ '--ends': ends.length } as CSSProperties} aria-hidden="true">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none">
        {ends.map(({ key, wire }, index) => {
          const far = ((index + 0.5) / ends.length) * 100
          const near = 50 + (index - middle) * (9 / ends.length)
          const path = side === 'app' ? `M0 ${far}C34 ${far} 22 ${near} 52 ${near}${meet ? `H72C80 ${near} 78 50 86 50` : ''}H100` : `M0 ${near}H48C78 ${near} 66 ${far} 100 ${far}`
          return <path key={key} d={path} data-wire={wire} />
        })}
      </svg>
    </span>
  )
}
