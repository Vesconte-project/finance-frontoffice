import MissingValue from '@/components/ui/MissingValue'
import type { DetailTiming, LeakageAudit } from '@/lib/model-lab/contract'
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
export const AUDIT_LEDE = 'Each test breaks the data on purpose: outcomes shuffled, inputs moved in time, a future input planted. A real result should fall apart under them.'
export const TIMING_LEDE = 'When each input was measured, when the model used it and when the trade was placed. An input used before it was known would be a leak.'

function Lede({ children }: { children: string }) {
  return <p className="mb-3 max-w-[60ch] text-body-sm text-content-secondary" data-block-lede="">{children}</p>
}

/** "Placebo and leakage" (finance-backend #152, `leakage_audit`): the tests that tried to break the result, values only, no state. */
export function LeakageAuditView({ audit, accent }: { audit: LeakageAudit; accent: string }) {
  return (
    <div>
      <Lede>{AUDIT_LEDE}</Lede>
      <AuditRows audit={audit} accent={accent} />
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
