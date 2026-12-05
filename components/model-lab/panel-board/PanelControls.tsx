'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useState } from 'react'
import AvailTag from '@/components/model-lab/frame/AvailTag'
import { BeingBuiltBadge } from '@/components/ui/BeingBuilt'
import SegmentedControl from '@/components/ui/SegmentedControl'
import { cn } from '@/lib/utils'

/** Build · Today: the panel's two views, as `?view=` (round-3 PanelToday). */
export function PanelViewSwitch({ value }: { value: 'build' | 'today' }) {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  return (
    <SegmentedControl
      options={['build', 'today'] as const}
      optionDetails={{ build: { label: 'Build' }, today: { label: 'Today' } }}
      value={value}
      onChange={(next) => {
        const query = new URLSearchParams(params.toString())
        if (next === 'today') query.set('view', 'today')
        else query.delete('view')
        // Each view has its own parts on a phone.
        query.delete('part')
        router.replace(`${pathname}?${query.toString()}`, { scroll: false })
      }}
      ariaLabel="Panel view"
      analyticsId="model-lab-panel-view"
    />
  )
}

const RULES = [
  { key: 'agree', label: 'N of M agree', what: 'Acts when enough members say yes', decision: false },
  { key: 'weighted', label: 'Weighted', what: 'Each vote counts by a weight you set', decision: false },
  { key: 'market', label: 'By market state', what: 'Trusts members that did best in similar markets', decision: false },
  { key: 'learned', label: 'Learned', what: 'A model learns how to combine votes', decision: true },
] as const
type RuleKey = (typeof RULES)[number]['key']

const TIMING = [
  { label: 'Hold at least', value: '2 trading days' },
  { label: 'Wait after leaving', value: '3 trading days' },
  { label: 'Alerts at most', value: '3 a week' },
] as const

/**
 * The rule card (round-3 PanelBuild). No rule can be saved yet: the choices only show what
 * each rule does; every rule and every timing carries its tag, and nothing here is sent.
 */
export function RuleCard() {
  const [rule, setRule] = useState<RuleKey>('agree')
  const [below, setBelow] = useState<'out' | 'half'>('out')
  return (
    <section aria-labelledby="panel-rule" className="min-w-0 rounded-md border border-[var(--line)] bg-[var(--surface)] px-4 py-5 md:px-6" data-board-element="panel-build.rule">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="panel-rule" className="text-[20px] font-medium text-content-primary">Rule</h2>
        {/* On a phone the four rules below are the choice: the switch would not fit the column. */}
        <div className="max-md:hidden">
        <SegmentedControl
          options={RULES.map((r) => r.key)}
          optionDetails={Object.fromEntries(RULES.map((r) => [r.key, { label: r.label }]))}
          value={rule}
          onChange={setRule}
          ariaLabel="Rule"
          analyticsId="model-lab-panel-rule"
        />
        </div>
      </div>
      <ul className="mt-4 border-t border-[var(--line)]">
        {RULES.map((r) => (
          <li key={r.key} className={cn('grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 border-b border-[var(--line)] py-2.5 md:grid-cols-[9.5rem_minmax(0,1fr)_auto]', rule === r.key ? 'text-content-primary' : null)} data-rule={r.key} aria-current={rule === r.key ? 'true' : undefined}>
            <span className={cn('text-[14px] font-medium', rule === r.key ? 'text-content-primary' : 'text-content-secondary')}>{r.label}</span>
            <span className="text-caption text-content-muted max-md:order-3 max-md:col-span-2">{r.what}</span>
            {r.decision ? <AvailTag tag="Needs a decision" reason="Whether a learned rule is offered is still being decided." /> : <BeingBuiltBadge />}
          </li>
        ))}
      </ul>
      <div className="grid gap-4 border-b border-[var(--line)] py-5 sm:grid-cols-2">
        <div className="space-y-2 opacity-60">
          <p className="text-caption text-content-muted">Agreement needed</p>
          <p className="flex items-center gap-2 font-mono text-[12px] text-content-muted">
            <span aria-hidden="true" className="inline-block h-3.5 w-3.5 rounded-full bg-[var(--text-small)]" />
            <span aria-hidden="true" className="inline-block h-3.5 w-3.5 rounded-full border border-dashed border-[var(--text-small)]" />
            Set at 2 members
          </p>
        </div>
        <div className="space-y-2">
          <p className="text-caption text-content-muted">When fewer agree</p>
          <SegmentedControl options={['out', 'half'] as const} optionDetails={{ out: { label: 'Stay out' }, half: { label: 'Half position' } }} value={below} onChange={setBelow} ariaLabel="When fewer agree" analyticsId="model-lab-panel-below" />
        </div>
      </div>
      <h3 className="mt-5 text-[17px] font-medium text-content-primary">Timing</h3>
      <ul className="mt-3 border-t border-[var(--line)]">
        {TIMING.map((t) => (
          <li key={t.label} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 border-b border-[var(--line)] py-2.5 md:grid-cols-[9.5rem_minmax(0,12.5rem)_1fr]" data-timing={t.label}>
            <span className="text-[14px] text-content-secondary">{t.label}</span>
            <span className="inline-flex h-8 items-center justify-between gap-2 rounded-md border max-md:order-3 max-md:col-span-2 border-[var(--line)] px-3 font-mono text-[13px] text-content-muted" aria-disabled="true">
              <span aria-hidden="true">−</span>
              {t.value}
              <span aria-hidden="true">+</span>
            </span>
            <span className="justify-self-end"><BeingBuiltBadge /></span>
          </li>
        ))}
      </ul>
    </section>
  )
}
