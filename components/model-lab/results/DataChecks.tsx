import MissingValue from '@/components/ui/MissingValue'
import type { AuditTest, DetailTiming, LeakageAudit } from '@/lib/model-lab/contract'
import { AUDIT_GROUP_WORDS, auditRan, auditTestWords } from '@/lib/model-lab/why-data'
import { PhoneLine } from '../PhoneFold'
import { reasonText, reasonWord } from '@/lib/model-lab/results'
import Fold from './Fold'
import { AuditRows, TimingClocks, TimingContract, TimingLines, TimingSummary } from '../run/breakit'

/*
 * The data story of the run report's "Leakage and timing" tab (FV-38: what the platform serves
 * stays on the report, in one reading for everyone). Each block opens with one line on what it shows, for a
 * reader new to it, then every served value, axis and reason, for an expert. Ink marks only;
 * the thesis's family colour is carried by the run's own mark (`accent`).
 */

/** One line on what a block shows, under its title. */
export const AUDIT_LEDE = 'Each test breaks the data on purpose: outcomes shuffled, inputs moved in time, a future input planted. Each row says what a good run shows.'
export const TIMING_LEDE = 'When each input was measured, when the model used it and when the trade was placed. An input used before it was known would be a leak.'

function Lede({ children }: { children: string }) {
  return <p className="mb-3 max-w-[60ch] text-body-sm text-content-secondary" data-block-lede="">{children}</p>
}

/** A test's served value on its group's line: the score under the test, the skill an input delay keeps, or "Not run". */
function auditShort(t: AuditTest): string {
  if (!auditRan(t) || t.observed === null) return `${auditTestWords(t)}: not run`
  if (t.test === 'input_delay' && t.skillRetained !== null) return `${auditTestWords(t)}: keeps ${Math.round(t.skillRetained * 100)}%`
  return `${auditTestWords(t)}: ${t.observed.toFixed(3)}`
}

/**
 * "Placebo and leakage" (finance-backend #152, `leakage_audit`): the tests that tried to break
 * the result, values only, no state. With `lines` (its evidence page, §10 P1 phone form, FV-40),
 * each group of tests opens from one line on a phone that keeps its served values while closed;
 * from 768 px every row is plain content. Nothing is dropped.
 */
export function LeakageAuditView({ audit, accent, lines = false }: { audit: LeakageAudit; accent: string; lines?: boolean }) {
  return (
    <div>
      <Lede>{AUDIT_LEDE}</Lede>
      <AuditRows
        audit={audit}
        accent={accent}
        group={lines ? (group, rows, node) => {
          const words = rows.map(auditShort)
          return (
            <PhoneLine
              label={AUDIT_GROUP_WORDS[group]}
              summary={words.map((w, i) => <span key={`${rows[i].test}:${rows[i].shiftDays ?? ''}:${i}`} className="whitespace-nowrap font-mono text-[12px]">{w}</span>)}
              keep={{ words: `${words.join('. ')}.`, analytics: `evidence-leak-${group}`, heading: 'h3' }}
              data={`audit-${group}`}
              className="mt-3 max-md:rounded-md max-md:border max-md:border-[var(--line)] md:mt-0"
              bodyClassName="max-md:border-t max-md:border-[var(--line)] max-md:px-3.5 max-md:pb-3 max-md:[&>[data-audit-group]]:mt-2"
            >
              {node}
            </PhoneLine>
          )
        } : undefined}
      />
    </div>
  )
}

/** "When data was known" (finance-backend #149, `timing`): the summary, the track of each group of inputs, the contract and, from v2, the clocks. */
export function TimingView({ timing, accent }: { timing: DetailTiming; accent: string }) {
  return (
    <div className="space-y-4" data-timing-view="">
      <div>
        <Lede>{TIMING_LEDE}</Lede>
        <TimingSummary timing={timing} />
      </div>
      {timing.inputs?.length ? (
        <TimingLines timing={timing} accent={accent} />
      ) : (
        <MissingValue variant="label" reason={reasonWord(timing.unavailable.inputs ?? 'not_recorded')} detail={reasonText(timing.unavailable.inputs ?? 'not_recorded')} subject="Inputs" />
      )}
      {/* FV-35 length: the contract and the clocks open from one line at every width (the page's one disclosure, C2). */}
      <Fold summary="How the times were set" from="never">
        <div className="space-y-4 border-t border-[var(--line)] pt-4">
          <TimingContract timing={timing} />
          <TimingClocks timing={timing} />
        </div>
      </Fold>
    </div>
  )
}
