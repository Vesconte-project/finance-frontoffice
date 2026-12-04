'use client'

import Link from 'next/link'
import PromptPanel from '@/components/ui/PromptPanel'
import { buttonClass } from '@/components/ui/Button'
import StatePrompt from '@/components/ui/StatePrompt'
import { stateCopy } from '@/lib/state-copy'
import type { AtlasCompanyPanel, AtlasDenial, AtlasZone, AtlasZonePanel } from '@/lib/atlas-model'
import { betweenRegions, coverageOf, linkText, movesWithOthers, namingNote, percent, type RegionChange } from '@/lib/atlas-panels'
import type { ProFeature, ThenAndNow } from '@/lib/atlas-pro'
import { atlasAuthHref, densityBands, type AtlasView } from '@/lib/atlas-signed-out'
import { marketLimitWait } from '@/lib/market-limit'
import { zoneColor } from './atlas-canvas'
import { PLANS_HREF, formatCap, strength } from './atlas-format'
import AtlasTieOrbit from './AtlasTieOrbit'
import base from './AtlasExplorer.module.css'
import styles from './AtlasPro.module.css'

export type PanelState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'company'; data: AtlasCompanyPanel }
  | { status: 'zone'; data: AtlasZonePanel }
  | { status: 'denied'; reason: AtlasDenial }
  /** The reader's budget is spent: minutes until more opens, when the answer said. */
  | { status: 'limited'; minutes: number | null }
  | { status: 'error' }

export type PanelAction = 'add' | 'compare' | 'test' | 'note'

type Props = {
  panel: PanelState
  /** Signed in: the budget's wait offers plans; signed out, a free account. */
  signedIn: boolean
  /** What the panel shows, carried through sign-up so the atlas reopens on it. */
  view: AtlasView
  zonesById: Map<string, AtlasZone>
  onRetry: () => void
  pro: boolean
  /** Pro: the company's move against an earlier week, when the movement has loaded. */
  then: ThenAndNow | null
  /** Pro and drawn on the map: how many of its strong ties are dashed red lines. */
  farTies: number
  onAction: (action: PanelAction, feature: ProFeature, anchor: HTMLElement) => void
  onCompany: (symbol: string) => void
  onZone: (zoneId: string) => void
  hues: ReadonlyMap<string, number>
  dark: boolean
  /** The largest reach on the map, for "Moves with others". */
  maxReach: number | null
  /** A region's rank on how tightly it moves (1–5, signed in) and, for Pro, its six-month moves in and out. */
  regionFacts?: (zoneId: string) => { dots: number | null; change: RegionChange | null }
}

/** How tightly a region's companies move together, against the other regions: 1–5 dots, beside the same in words. */
function Dots({ value }: { value: number }) {
  return (
    <span className={styles.dots} aria-hidden="true">
      {[1, 2, 3, 4, 5].map((dot) => <b key={dot} className={dot <= value ? styles.on : undefined} />)}
    </span>
  )
}

/** A state in the panel's place: the catalog's words, the caller's behaviour. */
function PanelState({ id, onRetry, view }: { id: 'atlas.panel.failed' | 'atlas.panel.signed-out' | 'atlas.panel.pro'; onRetry: () => void; view: AtlasView }) {
  const copy = stateCopy(id)
  const actions = id === 'atlas.panel.failed'
    ? <button type="button" className={buttonClass({ variant: 'primary', size: 'sm' })} onClick={onRetry}>{copy.primary}</button>
    : id === 'atlas.panel.signed-out'
      ? <AuthActions primary={copy.primary} secondary={copy.secondary} view={view} />
      : <Link href={PLANS_HREF} className={buttonClass({ variant: 'primary', size: 'sm' })}>{copy.primary}</Link>
  return <PromptPanel surface={copy.surface} status={copy.status} statusLabel={copy.statusLabel} title={copy.title} description={copy.description} actions={actions} />
}

/** Create account and Sign in, each back to the same view of the atlas. */
function AuthActions({ primary, secondary, view }: { primary: string; secondary?: string; view: AtlasView }) {
  return (
    <>
      <Link href={atlasAuthHref('sign-up', view)} className={buttonClass({ variant: 'primary', size: 'sm' })}>{primary}</Link>
      {secondary ? <Link href={atlasAuthHref('sign-in', view)} className={buttonClass({ variant: 'ghost', size: 'sm' })}>{secondary}</Link> : null}
    </>
  )
}

/** The budget is spent (429): not a fault, so no retry; when it frees up, and the way past it. */
function Limited({ minutes, signedIn, view }: { minutes: number | null; signedIn: boolean; view: AtlasView }) {
  const wait = marketLimitWait({ minutes })
  return signedIn ? (
    <StatePrompt id="atlas.limit.plan" params={{ wait }} actions={(copy) => (
      <Link href={PLANS_HREF} className={buttonClass({ variant: 'primary', size: 'sm' })}>{copy.primary}</Link>
    )} />
  ) : (
    <StatePrompt id="atlas.limit.signed-out" params={{ wait }} actions={(copy) => <AuthActions primary={copy.primary} secondary={copy.secondary} view={view} />} />
  )
}

/** A labelled bar: a share of something, coloured by region. */
function ShareBar({ label, value, width, color, onClick }: { label: string; value: string; width: number; color: string; onClick?: () => void }) {
  const body = (
    <>
      <span className={styles.shareHead}><span>{label}</span><small>{value}</small></span>
      <span className={styles.bar} aria-hidden="true"><b style={{ width: `${Math.round(Math.max(0, Math.min(1, width)) * 100)}%`, background: color }} /></span>
    </>
  )
  return onClick ? <button type="button" className={styles.share} onClick={onClick}>{body}</button> : <div className={styles.share}>{body}</div>
}

function SectionLabel({ title, note }: { title: string; note?: string }) {
  return <h3 className={base.panelHeading}>{title}{note ? <small className={styles.headingNote}>{note}</small> : null}</h3>
}

function CompanyLinks({ items }: { items: Array<{ symbol: string; name: string | null }> }) {
  return (
    <ul className={base.refs}>
      {items.map((item) => (
        <li key={item.symbol}>
          <Link prefetch={false} href={`/stocks/${encodeURIComponent(item.symbol)}`}><b>{item.symbol}</b>{item.name ? ` ${item.name}` : ''}</Link>
        </li>
      ))}
    </ul>
  )
}

/** The tools that attach to what the panel shows (pro-spec §7); locked with a dot for readers without Pro. */
function Actions({ kind, pro, onAction }: { kind: 'company' | 'zone'; pro: boolean; onAction: Props['onAction'] }) {
  const items: Array<[PanelAction, string, ProFeature]> = [
    ['add', kind === 'company' ? '+ Selection' : 'Select all', 'select'],
    ['compare', 'Compare', 'compare'],
    ['test', 'Test link', 'test'],
    ['note', 'Note', 'notebook'],
  ]
  return (
    <div className={styles.actions} role="group" aria-label="Tools">
      {items.map(([action, label, feature]) => (
        <button key={action} type="button" data-locked={pro ? undefined : ''} aria-label={pro ? undefined : `${label}: Pro`} onClick={(event) => onAction(action, feature, event.currentTarget)}>
          {label}
        </button>
      ))}
    </div>
  )
}

function Peers({ symbols, onCompany }: { symbols: string[]; onCompany: (symbol: string) => void }) {
  return (
    <>
      {symbols.map((symbol, index) => (
        <span key={symbol}>
          {index ? ' ' : ''}
          <button type="button" className={styles.peer} onClick={() => onCompany(symbol)}>{symbol}</button>
        </span>
      ))}
    </>
  )
}

function ThenNow({ then, onCompany }: { then: ThenAndNow; onCompany: (symbol: string) => void }) {
  return (
    <section aria-label="Then and now">
      <h3 className={base.panelHeading}>Then and now <small className={styles.headingNote}>vs {then.when}</small></h3>
      <div className={then.changed ? `${styles.thenNow} ${styles.changed}` : styles.thenNow}>
        <p className={styles.verdict}>{then.verdict}</p>
        <p>{then.region.map((part, index) => (part.bold ? <b key={index}>{part.text}</b> : <span key={index}>{part.text}</span>))}</p>
        {then.movement ? <p>{then.movement} <small>(every position drifts a little between snapshots)</small></p> : null}
        {then.tiesIn.length ? (
          <>
            <p>New among its 5 strongest ties: <Peers symbols={then.tiesIn} onCompany={onCompany} /></p>
            {then.tiesOut.length ? <p>No longer among them: <Peers symbols={then.tiesOut} onCompany={onCompany} /></p> : null}
          </>
        ) : <p>Same 5 strongest ties</p>}
      </div>
    </section>
  )
}

export default function AtlasPanel({ panel, signedIn, view, zonesById, onRetry, pro, then, farTies, onAction, onCompany, onZone, hues, dark, maxReach, regionFacts }: Props) {
  const color = (zoneId: string) => zoneColor(hues.get(zoneId) ?? 200, dark)
  const labelOf = (zoneId: string, fallback?: string | null) => (zonesById.get(zoneId)?.label ?? fallback ?? zoneId).replace(/_/g, ' ')
  if (panel.status === 'idle' || panel.status === 'loading') return <p className={base.muted} role="status">Loading…</p>
  if (panel.status === 'error') return <PanelState id="atlas.panel.failed" onRetry={onRetry} view={view} />
  if (panel.status === 'limited') return <Limited minutes={panel.minutes} signedIn={signedIn} view={view} />
  if (panel.status === 'denied') return <PanelState id={panel.reason === 'sign_in_required' ? 'atlas.panel.signed-out' : 'atlas.panel.pro'} onRetry={onRetry} view={view} />
  if (panel.status === 'zone') {
    const zone = panel.data
    const signedOut = zone.access.tier === 'signedOut'
    if (signedOut) {
      // Built from the map already on the page: its name, size, largest companies and tie counts.
      const links = zone.links.slice(0, 6)
      const maxTies = links[0]?.tieCount ?? 1
      const named = [...zone.leaders]
      // the patches on the map, said in words: how many of each band (the keyboard and screen-reader path)
      const bands = densityBands(zonesById.get(zone.zoneId) ?? { density: [] })
      return (
        <div>
          <p className={base.eyebrow}>Region</p>
          <h2 className={base.panelTitle}>{zone.label.replace(/_/g, ' ')}</h2>
          <div className={styles.chips}>
            <span>{zone.memberCount} companies</span>
          </div>
          {bands.length ? (
            <>
              <SectionLabel title="Where its companies are" note="patches on the map" />
              <ul className={base.densityBands} aria-label="Patches by companies in each">
                {bands.map((band) => (
                  <li key={band.band}>
                    <span className={base.densitySwatch} aria-hidden="true"
                      style={{ background: `radial-gradient(closest-side, color-mix(in srgb, ${color(zone.zoneId)} ${30 + band.shade * 22}%, transparent), transparent)` }} />
                    <span><b>{band.band}</b> companies</span>
                    <small>{band.patches === 1 ? '1 patch' : `${band.patches} patches`}</small>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
          {named.length ? (
            <>
              <SectionLabel title="Largest companies" />
              <CompanyLinks items={named} />
            </>
          ) : null}
          {links.length ? (
            <>
              <SectionLabel title="Tied to other regions" note="strong ties" />
              <div className={styles.shares}>
                {links.map((link) => (
                  <ShareBar key={link.zoneId} label={labelOf(link.zoneId)} value={String(link.tieCount)}
                    width={link.tieCount / maxTies} color={color(link.zoneId)} onClick={() => onZone(link.zoneId)} />
                ))}
              </div>
            </>
          ) : null}
          <div className={base.panelPrompt}>
            <PanelState id="atlas.panel.signed-out" onRetry={onRetry} view={view} />
          </div>
        </div>
      )
    }
    const naming = namingNote(zone.labelSource, zone.label, zone.labelSupport)
    const coverage = coverageOf(zonesById.get(zone.zoneId)?.contour ?? null)
    const links = zone.links.slice(0, 8)
    const maxTies = links[0]?.tieCount ?? 1
    const cap = formatCap(zone.totalMarketCap)
    const facts = regionFacts?.(zone.zoneId) ?? { dots: null, change: null }
    return (
      <div>
        <p className={base.eyebrow}>Region</p>
        <h2 className={base.panelTitle}>{zone.label.replace(/_/g, ' ')}</h2>
        <div className={styles.chips}>
          <span>{zone.memberCount} companies</span>
          {zone.sharedCount !== null ? <span>{zone.sharedCount} shared with other regions</span> : null}
          {zone.fidelity !== null ? <span>map accuracy {percent(zone.fidelity)}</span> : null}
        </div>
        <Actions kind="zone" pro={pro} onAction={onAction} />
        {naming ? <p className={styles.note}>{naming}</p> : null}
        <p className={styles.note}>Its outline holds {percent(coverage)} of its weight.</p>
        {zone.subIndustries.length ? (
          <>
            <SectionLabel title="Sub-industries" note="companies" />
            <div className={styles.shares}>
              {zone.subIndustries.map((item) => (
                <ShareBar key={item.industry} label={item.industry} value={String(item.count)} width={item.count / Math.max(1, zone.memberCount)} color={color(zone.zoneId)} />
              ))}
            </div>
          </>
        ) : null}
        {links.length ? (
          <>
            <SectionLabel title="Tied to other regions" note="strong ties · average" />
            <div className={styles.shares}>
              {links.map((link) => (
                <ShareBar key={link.zoneId} label={labelOf(link.zoneId)} value={linkText(link.tieCount, link.meanCorrelation).replace(' ties', '')}
                  width={link.tieCount / maxTies} color={color(link.zoneId)} onClick={() => onZone(link.zoneId)} />
              ))}
            </div>
          </>
        ) : null}
        {cap || zone.dominantSector || facts.dots !== null || facts.change ? (
          <div className={styles.metrics}>
            {cap ? <div className={styles.metricBox}><span>Market value here</span><strong>{cap}</strong></div> : null}
            {zone.dominantSector ? <div className={styles.metricBox}><span>Primary sector</span><strong>{zone.dominantSector}</strong></div> : null}
            {facts.dots !== null ? (
              <div className={styles.metricBox} title="How tightly its companies move together, against the other regions">
                <span>Moves together</span><strong><Dots value={facts.dots} />{facts.dots} of 5</strong>
              </div>
            ) : null}
            {facts.change ? (
              <div className={styles.metricBox} title="Companies that moved in or out in the last six months">
                <span>Last 6 months</span><strong>+{facts.change.joined} in · −{facts.change.left} out</strong>
              </div>
            ) : null}
          </div>
        ) : null}
        {zone.relevant.length ? (
          <>
            <SectionLabel title="Most relevant here" note="by weight in this region" />
            <div className={styles.grid}>
              {zone.relevant.map((item) => (
                <button key={item.symbol} type="button" onClick={() => onCompany(item.symbol)}>
                  <b>{item.symbol}</b><small>{item.name ?? ''}</small>{item.share < 0.95 ? <em>{percent(item.share)} here</em> : null}
                </button>
              ))}
            </div>
          </>
        ) : null}
        {zone.members.length ? (
          <>
            <h3 className={base.panelHeading}>All {zone.members.length} companies</h3>
            <ul className={base.refs}>
              {zone.members.map((member) => (
                <li key={member.symbol}>
                  <Link prefetch={false} href={`/stocks/${encodeURIComponent(member.symbol)}`}><b>{member.symbol}</b>{member.name ? ` ${member.name}` : ''}</Link>
                  {member.share !== null ? <span className={base.share}>{Math.round(member.share * 100)}% here</span> : null}
                </li>
              ))}
            </ul>
          </>
        ) : null}
      </div>
    )
  }
  const company = panel.data
  const signedOut = company.access.tier === 'signedOut'
  const cap = formatCap(company.marketCap)
  const accuracy = company.fidelity === null ? null : Math.round(company.fidelity * 10)
  const residual = company.lens === 'residual'
  const totals = residual && company.neighbours.some((neighbour) => neighbour.total !== null)
  if (signedOut) {
    // Its region, how its ties split between regions and its five strongest ties, as served; the rest
    // locked with their count only. Never a place on the map: the region is lit, not a point in it.
    const ties = [...company.neighbours].sort((a, b) => b.correlation - a.correlation || a.symbol.localeCompare(b.symbol)).slice(0, 5)
    const hidden = Math.max(0, company.neighbourCount - ties.length)
    const facts = [company.sector, company.industry, company.country, cap].filter(Boolean).join(' · ')
    return (
      <div>
        <p className={base.eyebrow}>{company.symbol}</p>
        <h2 className={base.panelTitle}>{company.name ?? company.symbol}</h2>
        {facts ? <p className={base.muted}>{facts}</p> : null}
        <p className={base.regionLine}>
          <b className={base.mono}>{company.symbol}</b> is in{' '}
          <button type="button" className={base.regionName} style={{ color: color(company.zoneId) }} onClick={() => onZone(company.zoneId)}>
            {labelOf(company.zoneId, company.zoneLabel).toUpperCase()}
          </button>
        </p>
        {company.memberships.length ? (
          <>
            <SectionLabel title="Where its ties land" note="share of its strongest ties" />
            <div className={styles.shares}>
              {company.memberships.map((membership) => (
                <ShareBar key={membership.zoneId} label={labelOf(membership.zoneId, membership.label)} value={percent(membership.share)}
                  width={membership.share} color={color(membership.zoneId)} onClick={() => onZone(membership.zoneId)} />
              ))}
            </div>
          </>
        ) : null}
        {ties.length || hidden ? (
          <>
            <SectionLabel title="Strongest ties" note={hidden ? `${ties.length} of ${company.neighbourCount}` : undefined} />
            <AtlasTieOrbit symbol={company.symbol} zoneId={company.zoneId} ties={ties} hidden={hidden}
              zoneOrder={company.memberships.map((membership) => membership.zoneId)} hues={hues} />
            <ul className={base.refs}>
              {ties.map((neighbour) => (
                <li key={neighbour.symbol}>
                  <Link prefetch={false} href={`/stocks/${encodeURIComponent(neighbour.symbol)}`}><b>{neighbour.symbol}</b>{neighbour.name ? ` ${neighbour.name}` : ''}</Link>
                  <span className={base.share}>{strength(neighbour.correlation)}<small className={styles.tieNumbers}> {neighbour.correlation.toFixed(2)}</small></span>
                </li>
              ))}
            </ul>
          </>
        ) : null}
        <div className={base.panelPrompt}>
          <StatePrompt id="atlas.company.signed-out" params={{ ticker: company.symbol, count: company.neighbourCount }}
            actions={(copy) => <AuthActions primary={copy.primary} secondary={copy.secondary} view={view} />} />
        </div>
        <Link prefetch={false} className={base.more} href={`/stocks/${encodeURIComponent(company.symbol)}`}>Open {company.symbol}</Link>
      </div>
    )
  }
  const reach = movesWithOthers(company.reach, maxReach)
  const metrics: Array<[string, string]> = []
  if (accuracy !== null) metrics.push(['Map accuracy here', `${accuracy} of 10`])
  if (reach) metrics.push(['Moves with others', reach])
  if (cap) metrics.push(['Market value', cap])
  if (company.volatility20d !== null) metrics.push(['20d volatility', percent(company.volatility20d)])
  return (
    <div>
      <p className={base.eyebrow}>{company.symbol}</p>
      <h2 className={base.panelTitle}>{company.name ?? company.symbol}</h2>
      <div className={styles.chips}>
        {company.industry ? <span>{company.industry}</span> : null}
        {company.country ? <span>{company.country}</span> : null}
        {company.loner ? <span>Moves on its own</span> : betweenRegions(company.memberships) ? <span>Between regions</span> : null}
      </div>
      <Actions kind="company" pro={pro} onAction={onAction} />
      <p className={styles.note}>
        On the map: <b>{labelOf(company.zoneId, company.zoneLabel)}</b>, because its price moves with those companies.
        {company.themes.length ? (
          <> Thematic funds group it as {company.themes.map((theme, index) => (
            <span key={theme.themeId}>{index ? ', ' : ''}<b>{theme.label}</b></span>
          ))}. The two can differ: one is how it trades, the other how it is labelled.</>
        ) : null}
      </p>
      {company.memberships.length ? (
        <>
          <SectionLabel title="Where it sits" note="share of its 15 strongest ties" />
          <div className={styles.shares}>
            {company.memberships.map((membership) => (
              <ShareBar key={membership.zoneId} label={labelOf(membership.zoneId, membership.label)} value={percent(membership.share)}
                width={membership.share} color={color(membership.zoneId)} onClick={() => onZone(membership.zoneId)} />
            ))}
          </div>
        </>
      ) : null}
      {metrics.length ? (
        <div className={styles.metrics}>
          {metrics.map(([label, value]) => <div key={label} className={styles.metricBox}><span>{label}</span><strong>{value}</strong></div>)}
        </div>
      ) : null}
      {accuracy !== null ? (
        <p className={styles.note}>
          {accuracy} of its 10 strongest relationships sit among its 10 nearest neighbours on the map.{pro && farTies > 0 ? ' The others are drawn as dashed red lines.' : ''}
        </p>
      ) : null}
      {then ? <ThenNow then={then} onCompany={onCompany} /> : null}
      {company.neighbours.length ? (
        <>
          <h3 className={base.panelHeading}>Strongest relationships {totals ? <small className={styles.headingNote}>beyond market · total</small> : residual ? null : <small className={styles.headingNote}>total</small>}</h3>
          <ul className={base.refs}>
            {company.neighbours.slice(0, 10).map((neighbour) => (
              <li key={neighbour.symbol}>
                <Link prefetch={false} href={`/stocks/${encodeURIComponent(neighbour.symbol)}`}><b>{neighbour.symbol}</b>{neighbour.name ? ` ${neighbour.name}` : ''}</Link>
                <span className={base.share}>
                  {strength(neighbour.correlation)}
                  <small className={styles.tieNumbers}> {neighbour.correlation.toFixed(2)}{totals && neighbour.total !== null ? ` · ${neighbour.total.toFixed(2)}` : ''}</small>
                  {neighbour.trend === 'stronger' ? <em className={`${styles.trend} ${styles.up}`} title="Stronger in the last six months than in the six before"> · ↑ stronger</em> : null}
                  {neighbour.trend === 'weaker' ? <em className={`${styles.trend} ${styles.down}`} title="Weaker in the last six months than in the six before"> · ↓ weaker</em> : null}
                </span>
              </li>
            ))}
          </ul>
        </>
      ) : null}
      <Link prefetch={false} className={base.more} href={`/stocks/${encodeURIComponent(company.symbol)}`}>Open {company.symbol}</Link>
    </div>
  )
}
