'use client'

import SegmentedControl from '@/components/ui/SegmentedControl'
import { useAskedParams } from '@/hooks/useAskedParams'

/**
 * The lens's two choices (round-3 FeaturesCatalogue and FeaturesDossier): the return window and
 * the benchmark. Each is an address (`?over=10&against=SPY`), so the page re-reads its statistics
 * on the server and the back button works.
 */
export default function LensControls({ horizons, horizon, against, benchmark }: { horizons: readonly { value: string; label: string }[]; horizon: string; against: readonly string[]; benchmark: string }) {
  const [chosen, ask] = useAskedParams()
  const go = (key: string, value: string) => ask({ [key]: value, page: null })
  const values = horizons.map((h) => h.value)
  return (
    <>
      <div className="col-span-2 flex min-w-0 flex-col gap-1.5 sm:col-span-1">
        <span className="text-xs text-content-muted">Return over</span>
        <SegmentedControl options={values} optionDetails={Object.fromEntries(horizons.map((h) => [h.value, { label: h.label }]))} value={chosen('over') ?? horizon} onChange={(v) => go('over', v)} ariaLabel="Return over" analyticsId="feature-lab-lens-over" />
      </div>
      <div className="flex min-w-0 flex-col gap-1.5">
        <span className="text-xs text-content-muted">Against</span>
        <SegmentedControl options={against} value={chosen('against') ?? benchmark} onChange={(v) => go('against', v)} ariaLabel="Against" analyticsId="feature-lab-lens-against" />
      </div>
    </>
  )
}
