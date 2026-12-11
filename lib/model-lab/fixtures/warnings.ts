import type { PreflightFinding, TestResults } from '../contract'

/*
 * The warnings a receipt stores (ENG-600), as finance-backend serves them under
 * `receipt.findings` (`app/model_lab_api.py` `_finding`: severity, title, detail, fix null).
 * The words are the backend's: the survivorship notice (`app/model_lab_compiler.py`
 * `survivorship_finding`, #238 and #240) with a made-up count, and two `adjusted` warnings of the
 * same compiler, which share one title.
 */
export type WarningsFixture = 'as-run' | 'none' | 'survivorship' | 'several'

export const SURVIVORSHIP_WARNING: PreflightFinding = {
  severity: 'warn',
  title: 'Survivorship bias',
  detail: "The full dataset holds today's listings plus 412 we no longer get prices for. Gaps include companies gone before we tracked them and the move after each one's last price.",
  fix: null,
}

export const SEVERAL_WARNINGS: readonly PreflightFinding[] = [
  { severity: 'warn', title: 'Adjusted to what the data allows', detail: 'Only 18 years of history are available; the test uses all of it.', fix: null },
  SURVIVORSHIP_WARNING,
  { severity: 'warn', title: 'Adjusted to what the data allows', detail: 'Market volatility may be missing on 12 of the 4520 sessions in this test; it takes no position on those days.', fix: null },
]

const STORED: Readonly<Record<Exclude<WarningsFixture, 'as-run'>, readonly PreflightFinding[]>> = {
  none: [],
  survivorship: [SURVIVORSHIP_WARNING],
  several: SEVERAL_WARNINGS,
}

/** The run's receipt with the findings the scenario stores; `as-run` keeps what the fixture quote gave. */
export function withStoredWarnings(results: TestResults, fixture: WarningsFixture): TestResults {
  if (fixture === 'as-run' || !results.receipt) return results
  return { ...results, receipt: { ...results.receipt, findings: STORED[fixture] } }
}
