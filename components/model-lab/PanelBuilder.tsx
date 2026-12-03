'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useRef, useState } from 'react'
import { Plus } from 'lucide-react'
import { buttonClass } from '@/components/ui/Button'
import PromptPanel from '@/components/ui/PromptPanel'
import { cn } from '@/lib/utils'
import type { LibraryModel, PanelRule, PanelSummary } from '@/lib/model-lab/contract'
import { labFetch } from '@/lib/model-lab/client'
import { CONDITION_LABELS, SKILL_SCALE, SKILL_THRESHOLD, skillPosition } from '@/lib/model-lab/conditions'
import { stateCopy } from '@/lib/state-copy'
import StockPicker from './StockPicker'
import { Section } from './ui'
import { CONDITION_KEYS, ModelNumber, SkillHead, SkillRow, SkillScaleKey } from './panel/PanelMarks'
import RetryDialog from './panel/RetryDialog'
import RuleEditor from './panel/RuleEditor'
import styles from './panel/panel.module.css'
import { labHref } from '@/lib/model-lab/ia'

const MIN_MODELS = 2
const MAX_MODELS = 6

type PanelBuilderProps = { library: readonly LibraryModel[]; preselected: readonly string[]; watchlist: readonly string[] }

const pct = (v: number) => `${Math.round(v * 100)}%`

/** Chosen models on one track per condition, the highest named; a condition none reaches 55% on says so. */
function Cover({ members }: { members: readonly { n: number; model: LibraryModel }[] }) {
  const ref = skillPosition(SKILL_THRESHOLD)
  return (
    <div className={cn(styles.cover, '@container')}>
      {CONDITION_KEYS.map((key) => {
        const points = members.map(({ n, model }) => ({ n, name: model.name, value: model.skill[key] })).filter((p): p is { n: number; name: string; value: number } => typeof p.value === 'number')
        const best = points.reduce<(typeof points)[number] | null>((top, p) => (top === null || p.value > top.value ? p : top), null)
        const sorted = [...points].sort((a, b) => a.value - b.value)
        // Dots that would touch step up and down so each number stays readable.
        const lift = new Map<number, number>()
        sorted.forEach((p, i) => {
          const prev = sorted[i - 1]
          const near = prev && Math.abs(skillPosition(p.value) - skillPosition(prev.value)) < 0.06
          lift.set(p.n, near ? (lift.get(prev.n) === 1 ? -1 : 1) : 0)
        })
        const covered = best !== null && best.value >= SKILL_THRESHOLD
        return (
          <div key={key} className={styles.coverRow}>
            <p className={styles.coverName}>
              {CONDITION_LABELS[key]}
              <small>{best === null ? null : covered ? `Best: ${best.n} at ${pct(best.value)}` : `None reaches ${pct(SKILL_THRESHOLD)}`}</small>
            </p>
            <div
              className={styles.coverTrack}
              role="img"
              aria-label={`${CONDITION_LABELS[key]}: ${points.map((p) => `${p.name} ${pct(p.value)}`).join(', ')}${covered ? '' : `. None reaches ${pct(SKILL_THRESHOLD)}`}`}
              style={{ ['--ref' as never]: ref }}
            >
              <b />
              {points.map((p) => (
                <span key={p.n} aria-hidden="true" className={styles.num} data-solid={p.value >= SKILL_THRESHOLD ? '' : undefined} data-size="sm" style={{ ['--at' as never]: skillPosition(p.value), ['--lift' as never]: lift.get(p.n) ?? 0 }}>
                  {p.n}
                </span>
              ))}
            </div>
          </div>
        )
      })}
      <div className={styles.coverRow} aria-hidden="true">
        <span />
        <div className={styles.coverScale}>
          <span style={{ left: 0 }}>{pct(SKILL_SCALE.min)}</span>
          <span style={{ left: `${ref * 100}%` }}>{pct(SKILL_THRESHOLD)}</span>
          <span style={{ left: '100%' }}>{pct(SKILL_SCALE.max)}</span>
        </div>
      </div>
    </div>
  )
}

/** Choose models you have tested, see where each one is skilled and whether they cover each other, and say how they combine. */
export default function PanelBuilder({ library, preselected, watchlist }: PanelBuilderProps) {
  const router = useRouter()
  const [name, setName] = useState('')
  const [chosen, setChosen] = useState<string[]>(() => preselected.filter((id, i, all) => library.some((m) => m.runId === id) && all.indexOf(id) === i).slice(0, MAX_MODELS))
  const [rule, setRule] = useState<PanelRule>('agree')
  const [needed, setNeeded] = useState(2)
  const [assets, setAssets] = useState<string[]>([...watchlist])
  const [state, setState] = useState<'idle' | 'saving' | 'failed'>('idle')
  const createRef = useRef<HTMLButtonElement>(null)

  const members = chosen.map((runId, i) => ({ n: i + 1, model: library.find((m) => m.runId === runId)! })).filter((m) => m.model)
  const needNow = Math.min(needed, Math.max(1, members.length))
  const valid = members.length >= MIN_MODELS && name.trim().length > 0
  const full = chosen.length >= MAX_MODELS
  const empty = stateCopy('lab.panels.library-empty')

  function toggle(runId: string) {
    setChosen((current) => (current.includes(runId) ? current.filter((id) => id !== runId) : current.length >= MAX_MODELS ? current : [...current, runId]))
  }

  async function create() {
    if (!valid || state === 'saving') return
    setState('saving')
    try {
      const panel = await labFetch<PanelSummary>('panels', { method: 'POST', body: { name: name.trim(), memberRunIds: chosen, rule, agreementNeeded: needNow, assets } })
      router.push(labHref.panel(panel.id))
    } catch {
      setState('failed')
    }
  }

  return (
    <div className="space-y-6">
      <Section title="Name">
        <label className="block">
          <span className="sr-only">Panel name</span>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="For example: Core panel" className="h-11 w-full max-w-md rounded-md border border-[var(--line)] bg-[var(--surface)] px-3 text-body-sm text-content-primary focus-visible:outline-2 focus-visible:outline-[var(--accent)]" />
        </label>
      </Section>

      <Section title="Models" aside={library.length ? `${members.length} of ${MAX_MODELS} chosen` : undefined}>
        {library.length === 0 ? (
          <PromptPanel
            surface="inline"
            status={empty.status}
            statusLabel={empty.statusLabel}
            title={empty.title}
            description={empty.description}
            actions={<Link href={labHref.newThesis()} className={buttonClass({ size: 'sm' })}>{empty.primary}</Link>}
          />
        ) : (
          <div className={cn('@container', styles.skillArea)}>
            <div className="mb-2 grid gap-x-5 gap-y-2 px-[13px] @3xl:grid-cols-[minmax(0,1fr)_27rem] @3xl:items-end">
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-caption text-content-muted">
                Hit rate on days like this
                <SkillScaleKey />
              </p>
              <SkillHead />
            </div>
            <ul className="grid gap-2" aria-label="Tested models">
              {library.map((m) => {
                const at = chosen.indexOf(m.runId)
                const on = at >= 0
                return (
                  <li key={m.id}>
                    <button
                      type="button"
                      aria-pressed={on}
                      aria-disabled={!on && full ? true : undefined}
                      onClick={() => toggle(m.runId)}
                      className={cn(
                        'grid min-h-11 w-full cursor-pointer gap-x-5 gap-y-2 rounded-md border px-3 py-2.5 text-left focus-visible:outline-2 focus-visible:outline-[var(--accent)] @3xl:grid-cols-[minmax(0,1fr)_27rem] @3xl:items-center',
                        on ? 'border-[var(--text)] shadow-[inset_0_0_0_1px_var(--text)]' : 'border-[var(--line)] bg-[var(--surface)] hover:border-[var(--line-strong)]',
                        !on && full && 'cursor-not-allowed opacity-60'
                      )}
                    >
                      <span className="flex min-w-0 items-start gap-3">
                        {on ? <ModelNumber n={at + 1} solid /> : <span aria-hidden="true" className={styles.num}><Plus className="h-3 w-3" strokeWidth={2} /></span>}
                        <span className="min-w-0">
                          <span className="block text-sm font-medium text-content-primary">{m.name}</span>
                          <span className="block font-mono text-[11px] text-content-muted">{m.how}</span>
                        </span>
                      </span>
                      <SkillRow skill={m.skill} />
                    </button>
                  </li>
                )
              })}
            </ul>
            {full ? <p className="mt-3 text-caption text-content-muted">{MAX_MODELS} is the most a panel takes.</p> : null}
          </div>
        )}
      </Section>

      {members.length >= MIN_MODELS ? (
        <Section title="What these models cover" aside="Hit rate on days like this, by chosen model">
          <Cover members={members} />
        </Section>
      ) : null}

      <Section title="How they combine">
        <RuleEditor of={members.length} rule={rule} needed={needNow} onRule={setRule} onNeeded={setNeeded} />
      </Section>

      <Section title="Stocks">
        <StockPicker value={assets} onChange={setAssets} />
      </Section>

      <div className="flex flex-wrap items-center gap-3">
        <button ref={createRef} type="button" onClick={create} disabled={!valid} aria-disabled={state === 'saving' || undefined} className={cn(buttonClass(), 'disabled:cursor-not-allowed disabled:opacity-50')}>
          {state === 'saving' ? 'Creating…' : 'Create panel'}
        </button>
        {!valid ? <p className="text-caption text-content-muted">{name.trim() ? `Choose at least ${MIN_MODELS} models.` : 'Name it and choose at least two models.'}</p> : null}
      </div>
      <RetryDialog open={state === 'failed'} id="lab.panels.create.failed" onClose={() => setState('idle')} onRetry={() => void create()} returnFocusRef={createRef} />
    </div>
  )
}
