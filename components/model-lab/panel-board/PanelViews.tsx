import Link from 'next/link'
import FamilyMark from '@/components/model-lab/frame/FamilyMark'
import BeingBuilt, { BeingBuiltBadge, BeingBuiltCell } from '@/components/ui/BeingBuilt'
import { buttonClass } from '@/components/ui/Button'
import { boardElement } from '@/lib/model-lab/board-elements'
import { labHref } from '@/lib/model-lab/ia'
import { stocksLabel } from '@/lib/model-lab/lab-home'
import { factReason, horizonWords, refusalWords, type FactMatch, type JoinModel, type JoinRow, type PanelJoin } from '@/lib/model-lab/panel-join'
import { formatFullDay } from '@/lib/format-date'
import { cn } from '@/lib/utils'
import { RuleCard } from './PanelControls'

/*
 * A panel's two views (round-3 PanelBuild and PanelToday), for one member 1. Who can join is
 * BE-42's served answer, never re-derived here; everything a panel would need storage or
 * daily calls for stays in place as "Being built" (no panel can be saved, and no model calls
 * a day yet: `daily_inference_not_available`, `test_calls_not_served`).
 */

export type Member = Readonly<{ id: string; statement: string; keptAt: string; kind: string | null; family: string }>

const EYEBROW = 'font-mono text-[12px] uppercase tracking-[0.12em] text-content-muted'
const DASHED = 'inline-flex h-6 items-center rounded-[3px] border border-dashed border-[var(--line-strong)] px-2 text-caption text-content-muted'

/** The anchor's served facts, or null when who-can-join is not served. */
export type Anchor = Readonly<{ model: JoinModel; rows: readonly JoinRow[]; byId: ReadonlyMap<string, JoinModel> }>

export function anchorOf(join: PanelJoin | null): Anchor | null {
  if (join?.state !== 'available' || !join.anchor) return null
  const byId = new Map(join.models.map((m) => [m.id, m]))
  const model = byId.get(join.anchor.modelId)
  return model ? { model, rows: join.anchor.rows, byId } : null
}

function Check({ match }: { match: FactMatch }) {
  if (match === 'same') return <span aria-label="Same" className="text-content-primary">✓</span>
  if (match === 'differs') return <span aria-label="Differs" className="text-content-muted">✕</span>
  return <span aria-label="Not known" className="inline-block h-2.5 w-2.5 rounded-full border border-dashed border-[var(--text-small)]" />
}

function MemberNumber({ n, filled = true }: { n: number; filled?: boolean }) {
  return (
    <span aria-hidden="true" className={cn('inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[12px]', filled ? 'border-[1.5px] border-[var(--text)] text-content-primary' : 'border border-dashed border-[var(--text-small)] text-content-muted')}>{n}</span>
  )
}

/** Who can join, from BE-42's anchor rows: member 1 first, then those that can join, then those refused. */
export function WhoCanJoin({ anchor, jobName }: { anchor: Anchor | null; jobName: (job: string | null) => string }) {
  if (!anchor) {
    return (
      <BeingBuilt size="block" height={398} label="Who can join" headingLevel="h2" element="panel-build.who-can-join">
        Each kept model, and whether its job, stocks and horizon match member 1.
      </BeingBuilt>
    )
  }
  const m = anchor.model
  const order = (r: JoinRow) => (r.anchor ? 0 : r.joins ? 1 : 2)
  const rows = [...anchor.rows].sort((a, b) => order(a) - order(b)).slice(0, 6)
  const rest = anchor.rows.length - rows.length
  const fact = (model: JoinModel | undefined, which: 'job' | 'stocks' | 'horizon'): string => {
    if (!model) return ''
    if (which === 'job') return model.job ? jobName(model.job) : factReason(model.unavailable.job)[0]
    if (which === 'stocks') return model.stocks ? stocksLabel(model.stocks.assets) ?? '' : factReason(model.unavailable.stocks)[0]
    return model.horizonDays ? horizonWords(model.horizonDays) : factReason(model.unavailable.horizon)[0]
  }
  return (
    <section aria-labelledby="who-can-join" className="rounded-md border border-[var(--line)] bg-[var(--surface)] px-6 py-5" {...boardElement('panel-build.who-can-join')} data-who-can-join="">
      <h2 id="who-can-join" className="text-[20px] font-medium text-content-primary">Who can join</h2>
      <ul className="mt-3 flex flex-wrap gap-2.5" aria-label="Member 1 sets">
        {(['job', 'stocks', 'horizon'] as const).map((k) => (
          <li key={k} className="inline-flex h-8 items-center gap-2 rounded-full border border-[var(--line)] px-3 text-[13px] text-content-primary" data-join-chip={k}>
            <span aria-hidden="true">✓</span>
            Same {k}
            <span className="font-mono text-[12px] text-content-muted">{fact(m, k)}</span>
          </li>
        ))}
      </ul>
      <div className="mt-5 overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-[14px]">
          <thead>
            <tr className="border-b border-[var(--line)]">
              {['Kept model', 'Job', 'Stocks', 'Horizon', 'Result'].map((h) => <th key={h} scope="col" className={cn(EYEBROW, 'pb-2 font-normal')}>{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const model = anchor.byId.get(r.modelId)
              return (
                <tr key={r.modelId} className="border-b border-[var(--line)] align-middle" data-join-row={r.modelId} data-joins={r.joins ? 'yes' : 'no'}>
                  <th scope="row" className="max-w-[18rem] py-3.5 pr-4 font-normal">
                    <span className="flex min-w-0 items-center gap-2 text-content-primary" title={model?.statement}>
                      <span aria-hidden="true" className="inline-block h-3 w-3 shrink-0 rounded-full border-2 border-[var(--text-small)]" />
                      <span className="truncate">{model?.statement}</span>
                    </span>
                  </th>
                  {(['job', 'stocks', 'horizon'] as const).map((k) => (
                    <td key={k} className={cn('py-3.5 pr-4', r[k] === 'same' ? 'text-content-primary' : 'text-content-muted')}>
                      <span className="inline-flex items-center gap-2"><Check match={r[k]} />{fact(model, k)}</span>
                    </td>
                  ))}
                  <td className="py-3.5">
                    {r.anchor ? (
                      <span className="inline-flex items-center gap-2 font-medium text-content-primary"><MemberNumber n={1} />Member 1</span>
                    ) : r.joins ? (
                      <span className="text-content-primary">Can join</span>
                    ) : (
                      <span className="block">
                        <span className="block text-content-primary">Refused</span>
                        <span className="block text-caption text-content-muted">{refusalWords(r, model)}</span>
                      </span>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-4 text-caption text-content-muted">Member 1 sets the job, stocks and horizon.{rest > 0 ? ` ${rest} more kept models not shown.` : ''}</p>
    </section>
  )
}

/** Members: member 1, the slot for a second, and what cannot be done yet. */
export function MembersCard({ member, anchor, jobName }: { member: Member; anchor: Anchor | null; jobName: (job: string | null) => string }) {
  const m = anchor?.model
  const joiners = anchor ? anchor.rows.filter((r) => r.joins && !r.anchor).length : null
  return (
    <section aria-labelledby="panel-members" className="rounded-md border border-[var(--line)] bg-[var(--surface)] px-6 py-5" {...boardElement('panel-build.members')}>
      <div className="flex items-center justify-between">
        <h2 id="panel-members" className="text-[20px] font-medium text-content-primary">Members</h2>
        <span className="font-mono text-[14px] text-content-primary">1 of 2</span>
      </div>
      <div className="mt-4 flex items-start gap-3 rounded-md border border-[var(--line-strong)] px-4 py-3.5" data-member="1">
        <MemberNumber n={1} />
        <div className="min-w-0 flex-1">
          <FamilyMark family={member.family} className="flex w-full text-[14px] font-medium"><span title={member.statement}>{member.statement}</span></FamilyMark>
          <p className="mt-1 pl-5 text-caption text-content-muted">{member.kind ? `${member.kind} · ` : ''}kept {formatFullDay(member.keptAt) ?? member.keptAt}</p>
        </div>
      </div>
      <div className="mt-3 flex items-start gap-3 rounded-md border border-dashed border-[var(--line-strong)] px-4 py-3.5" data-member="2">
        <MemberNumber n={2} filled={false} />
        <div className="min-w-0">
          <p className="text-[14px] text-content-primary">{joiners ? `${joiners} kept ${joiners === 1 ? 'model' : 'models'} can join` : 'One more model like this'}</p>
          {m ? (
            <p className="mt-1 text-caption text-content-muted">{[m.job ? jobName(m.job) : null, m.stocks ? stocksLabel(m.stocks.assets) : null, m.horizonDays ? horizonWords(m.horizonDays) : null].filter(Boolean).join(' · ')}</p>
          ) : (
            <BeingBuiltCell subject="Same job, stocks and horizon" width={260} height={22} className="mt-1" />
          )}
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2.5">
        <Link href={labHref.newThesis()} className={buttonClass({ size: 'sm' })}>Start a thesis</Link>
        <button type="button" disabled className={cn(buttonClass({ variant: 'secondary', size: 'sm' }), 'opacity-60')}>Save draft</button>
        <BeingBuiltBadge />
      </div>
      <p className="mt-2 text-caption text-content-muted">A new member needs the same job, stocks and horizon.</p>
      <div className="mt-5 border-t border-[var(--line)] pt-5">
        <span className="flex flex-wrap items-center gap-2.5">
          <button type="button" disabled className={cn(buttonClass({ variant: 'secondary', size: 'sm' }), 'border-dashed opacity-60')}>Switch on</button>
          <BeingBuiltBadge />
        </span>
        <p className="mt-2 text-caption text-content-muted">Needs 2 members.</p>
      </div>
    </section>
  )
}

export function BuildView({ member, anchor, jobName }: { member: Member; anchor: Anchor | null; jobName: (job: string | null) => string }) {
  return (
    <div className="space-y-6" data-panel-view="build">
      <WhoCanJoin anchor={anchor} jobName={jobName} />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,420fr)_minmax(0,756fr)]">
        <MembersCard member={member} anchor={anchor} jobName={jobName} />
        <RuleCard />
      </div>
    </div>
  )
}

/** Today, as a preview: each stock of member 1, its call (being built), the empty second seat, and the panel's call (no rule set). */
export function TodayView({ member, anchor, buildHref }: { member: Member; anchor: Anchor | null; buildHref: string }) {
  const m = anchor?.model
  const joiners = anchor ? anchor.rows.filter((r) => r.joins && !r.anchor).length : 0
  return (
    <div className="space-y-10" data-panel-view="today">
      <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,872fr)_minmax(0,280fr)]">
        {m?.stocks ? (
          <section aria-labelledby="today-preview" className="min-h-[440px] min-w-0" {...boardElement('panel-today.today-preview')}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="today-preview" className="text-[20px] font-medium text-content-primary">Today, as a preview</h2>
              <BeingBuiltBadge />
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-caption text-content-muted">
              <span className="flex items-center gap-4">
                <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="text-content-primary">▲</span>In</span>
                <span className="inline-flex items-center gap-1.5"><span aria-hidden="true">○</span>Out</span>
                <span>Small figures: how sure</span>
              </span>
              <span className="flex items-center gap-2">
                <span className="rounded-[3px] border border-[var(--line)] px-1.5 font-mono text-[12px]">{stocksLabel(m.stocks.assets)}</span>
                {m.horizonDays ? <span>{horizonWords(m.horizonDays)}</span> : null}
              </span>
            </div>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[620px] text-left text-[14px]">
                <thead>
                  <tr className="border-b border-[var(--line)]">
                    <th scope="col" className={cn(EYEBROW, 'pb-2 font-normal')}>Stock</th>
                    <th scope="col" className="pb-2 font-normal"><span className="inline-flex max-w-[15rem] items-center gap-2 text-[13px] text-content-primary"><MemberNumber n={1} /><span className="truncate" title={member.statement}>{member.statement}</span></span></th>
                    <th scope="col" className="pb-2 font-normal"><span className="inline-flex items-center gap-2 text-[13px] text-content-muted"><MemberNumber n={2} filled={false} />Not chosen</span></th>
                    <th scope="col" className={cn(EYEBROW, 'pb-2 font-normal')}>Agree</th>
                    <th scope="col" className={cn(EYEBROW, 'pb-2 font-normal')}>Panel call</th>
                  </tr>
                </thead>
                <tbody>
                  {m.stocks.assets.map((symbol) => (
                    <tr key={symbol} className="border-b border-[var(--line)]" data-preview-row={symbol}>
                      <th scope="row" className="py-2.5 font-mono text-[14px] font-medium text-content-primary">{symbol}</th>
                      <td className="py-2.5"><BeingBuiltCell subject={`${symbol}, member 1’s call`} width={130} height={26} /></td>
                      <td className="py-2.5"><span className={DASHED}>No member</span></td>
                      <td className="py-2.5"><BeingBuiltCell subject={`${symbol}, members agreeing`} width={110} height={26} /></td>
                      <td className="py-2.5"><span className={DASHED}>Not set</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ) : (
          <BeingBuilt size="chart" height={470} label="Today, as a preview" headingLevel="h2" element="panel-today.today-preview">
            Each of member 1’s stocks, in or out today, and how many members agree.
          </BeingBuilt>
        )}
        <aside aria-labelledby="how-read" className="min-w-0" {...boardElement('panel-today.how-read')}>
          <h2 id="how-read" className="text-[17px] font-medium text-content-primary">How it’s read</h2>
          <ul className="mt-3 border-t border-[var(--line)] text-[14px] text-content-secondary">
            <li className="flex items-center gap-4 border-b border-[var(--line)] py-3"><MemberNumber n={1} />Each member says in or out per stock.</li>
            <li className="flex items-center gap-4 border-b border-[var(--line)] py-3"><span aria-hidden="true" className="inline-flex w-5 gap-0.5"><span className="h-2 w-2 rounded-full bg-content-primary" /><span className="h-2 w-2 rounded-full border border-dashed border-[var(--text-small)]" /></span>Enough members agree: the panel is in.</li>
            <li className="flex items-center gap-4 border-b border-[var(--line)] py-3"><span aria-hidden="true" className="w-5 font-mono text-[12px] text-content-muted">N/M</span>You set how many, at 2 members.</li>
          </ul>
          <p className="mt-5 text-caption text-content-muted">Member 1, today</p>
          <BeingBuiltCell subject="Member 1’s stocks in and out today" width={200} height={56} className="mt-2" />
        </aside>
      </div>
      <div className="grid items-start gap-10 lg:grid-cols-2">
        <BeingBuilt size="chart" height={290} label="Member 1 on past days" headingLevel="h2" element="panel-today.past-days">
          The share of test days member 1 said in, for each stock.
        </BeingBuilt>
        <section aria-labelledby="before-live" className="rounded-md border border-[var(--line)] bg-[var(--surface)] px-6 py-5" {...boardElement('panel-today.before-live')}>
          <h2 id="before-live" className="text-[20px] font-medium text-content-primary">Before it runs live</h2>
          <ul className="mt-3 border-t border-[var(--line)]">
            {[
              ['A second member', joiners ? `${joiners} kept ${joiners === 1 ? 'model' : 'models'} can join` : 'One more model like this'],
              ['Daily calls', 'Kept models call each trading day'],
              ['A live slot', 'One slot on your plan'],
              ['Agreement history', 'Drawn from both members’ test calls'],
            ].map(([name, what]) => (
              <li key={name} className="grid grid-cols-[11rem_minmax(0,1fr)_auto] items-center gap-3 border-b border-[var(--line)] py-3" data-before-live={name}>
                <span className="text-[14px] font-medium text-content-primary">{name}</span>
                <span className="text-caption text-content-muted">{what}</span>
                <BeingBuiltBadge />
              </li>
            ))}
          </ul>
          <Link href={buildHref} className={cn(buttonClass({ size: 'sm' }), 'mt-5')}>Edit draft</Link>
        </section>
      </div>
    </div>
  )
}
