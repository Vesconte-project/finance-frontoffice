'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { FIXTURE_STATE_COOKIE, serializeFixtureState, type FixtureState } from '@/lib/model-lab/fixtures/source'
import { setPreferenceCookie } from '@/lib/model-lab/cookies'
import { cn } from '@/lib/utils'

const GROUPS: readonly { key: keyof FixtureState; label: string; options: readonly (readonly [string, string])[] }[] = [
  { key: 'role', label: 'Who', options: [['investor', 'Investor'], ['admin', 'Admin']] },
  { key: 'plan', label: 'Plan', options: [['pro', 'Pro'], ['free', 'Free']] },
  { key: 'runs', label: 'Tests', options: [['open', 'Open'], ['unconfirmed', 'Plan not confirmed']] },
  { key: 'account', label: 'Account', options: [['full', 'With theses'], ['many', 'Many theses'], ['empty', 'Empty']] },
  { key: 'credits', label: 'Credit', options: [['plenty', 'Plenty'], ['low', 'Almost out'], ['none', 'Used up']] },
  // thesis unit: the run outcomes and one thesis's detail.
  { key: 'run', label: 'Next run', options: [['ok', 'Works'], ['fail', 'Fails'], ['fail-kept', 'Fails, no refund'], ['queued', 'Waits'], ['stalls', 'Stops updating']] },
  { key: 'thesis', label: 'Thesis', options: [['full', 'As built'], ['new', 'New'], ['busy', 'Busy'], ['failing', 'Evidence fails']] },
  { key: 'data', label: 'Data', options: [['fresh', 'Fresh'], ['partial', 'Partial'], ['stale', 'Stale']] },
  { key: 'alerts', label: 'Alerts', options: [['some', 'Some'], ['many', 'Many'], ['none', 'None'], ['fail', 'Fails'], ['closed', 'Not served']] },
  // composer unit
  { key: 'composer', label: 'Composer', options: [['ok', 'Works'], ['long-list', 'Long list'], ['quote-fail', 'Price fails'], ['quote-refused', 'Too many variants'], ['refuse-quota', 'Run: allowance'], ['refuse-storage', 'Run: storage full'], ['refuse-forbidden', 'Run: no access'], ['refuse-unavailable', 'Run: not ready']] },
  // B4.8: the model settings route served, or not (an older backend).
  { key: 'settings', label: 'Model settings', options: [['on', 'Served'], ['absent', 'Not served']] },
  { key: 'detail', label: 'Run bundle', options: [['v1', 'As today'], ['v2', 'With engine exports']] },
  { key: 'set', label: 'Set', options: [['plain', 'Nothing kept'], ['kept', 'One kept'], ['partial', 'Kept, one failed']] },
  // The hold-out (B3.1), and as a step of its own (ENG-504): seen on a run that keeps months apart.
  { key: 'holdout', label: 'Months kept apart', options: [['none', 'None'], ['kept', 'Kept'], ['seen', 'Seen before'], ['other', 'No variant kept'], ['missing', 'Paid, no numbers']] },
  { key: 'holdoutStep', label: 'Hold-out step', options: [['absent', 'Not served'], ['ask', 'Can be asked'], ['bare', 'Time not known'], ['stored', 'Numbers stored'], ['price', 'Price changes'], ['queued', 'Waits'], ['running', 'Runs'], ['cancelling', 'Being cancelled'], ['failed', 'No numbers'], ['unrecorded', 'No reason stored'], ['cancelled', 'Cancelled'], ['opened', 'Opened'], ['looked', 'Opened by other runs'], ['sibling', 'Another variant opened']] },
  { key: 'periods', label: 'Test periods', options: [['absent', 'Not served'], ['all', 'All scored'], ['left-out', 'Some left out'], ['missing', 'Not recorded']] },
  { key: 'days', label: 'Days counted', options: [['absent', 'Not served'], ['new', 'A new run'], ['old', 'An older run'], ['old-short', 'An older run, days missing'], ['unrecorded', 'Not recorded'], ['mixed', 'Old beside new']] },
  { key: 'review', label: 'Review', options: [['some', 'Served'], ['closed', 'Not served']] },
  // FO-1: the capabilities payload, the run index's scale and the universe resolver.
  { key: 'capabilities', label: 'Capabilities', options: [['v1', 'As served'], ['rich', 'Layout example'], ['absent', 'Not served'], ['fail', 'Fails']] },
  { key: 'scale', label: 'Runs index', options: [['normal', 'This account'], ['heavy', '486 runs']] },
  { key: 'universes', label: 'Stock rules', options: [['served', 'As served'], ['dataset-gaps', 'Price days missing'], ['pre-dataset', 'No price days'], ['dataset-not-published', 'Data not published'], ['dataset-unreadable', 'Data unreadable'], ['needs-data', 'Data missing'], ['not-open', 'No resolver']] },
  // FO-5: the run index's states (404 until finance-backend#199 is installed).
  { key: 'runIndex', label: 'Runs list', options: [['served', 'Served'], ['paged', 'Paged by two'], ['absent', 'Not installed'], ['fail', 'Fails'], ['timeout', 'Times out'], ['unauthorized', 'Signed out']] },
  { key: 'remove', label: 'Delete', options: [['ok', 'Works'], ['off', 'Not served'], ['busy', 'Refused: running'], ['proposed', 'Refused: proposed'], ['read-only', 'Refused: role'], ['often', 'Too many today'], ['erasing', 'Undo: erasing'], ['fail', 'Fails'], ['signed-out', 'Signed out'], ['unread', 'List fails'], ['slow', 'List is slow']] },
]

/** Only rendered on fixture data: lets a reviewer put the whole Model Lab into any state. */
export default function PreviewStates({ state }: { state: FixtureState }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [, start] = useTransition()

  function set(key: keyof FixtureState, value: string) {
    const next = { ...state, [key]: value } as FixtureState
    setPreferenceCookie(FIXTURE_STATE_COOKIE, serializeFixtureState(next))
    start(() => router.refresh())
  }

  return (
    <div className="fixed bottom-4 right-4 z-40 flex flex-col items-end gap-2">
      {open ? (
        <div role="group" aria-label="Preview states" className="w-72 space-y-3 rounded-md border border-[var(--line-strong)] bg-[var(--surface)] p-4 shadow-none">
          <p className="text-caption uppercase tracking-[0.14em] text-content-muted">Preview states · synthetic data</p>
          {GROUPS.map((g) => (
            <div key={g.key} role="group" aria-label={g.label} className="space-y-1">
              <div className="text-caption text-content-muted">{g.label}</div>
              <div className="flex flex-wrap gap-1">
                {g.options.map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    data-preview={`${g.key}|${value}`}
                    aria-pressed={state[g.key] === value}
                    onClick={() => set(g.key, value)}
                    className={cn(
                      'h-8 cursor-pointer rounded-md border px-2.5 text-label-sm focus-visible:outline-2 focus-visible:outline-[var(--accent)]',
                      state[g.key] === value ? 'border-[var(--accent)] bg-[var(--surface-soft)] text-content-primary' : 'border-[var(--line)] text-content-secondary hover:text-content-primary'
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : null}
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="h-9 cursor-pointer rounded-md border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-label-sm text-content-primary focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
      >
        States
      </button>
    </div>
  )
}
