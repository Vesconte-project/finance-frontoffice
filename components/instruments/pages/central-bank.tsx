import { findBeingBuilt, tabsOfKind } from '@/components/instruments/BeingBuiltPage'
import CentralBankOverview from '@/components/instruments/pages/central-bank-overview'
import CentralBankPath from '@/components/instruments/pages/central-bank-path'
import CentralBankRateChanges from '@/components/instruments/pages/central-bank-rate-changes'
import { TabCode } from '@/components/instruments/tabs/central-bank'
import { BEING_BUILT } from '@/lib/instruments/being-built'
import { inHand, instrumentEvents } from '@/lib/instruments/events-source'
import { instrumentHref } from '@/lib/instruments/href'
import { haveMeetings } from '@/lib/instruments/meetings'
import type { InstrumentContent, InstrumentSource } from '@/lib/instruments/page'
import { bankStudy, findBank } from '@/lib/instruments/rates-source'

/** Every figure is the backend's. What it has nothing for yet says «Being built», in its place. */
async function find(slug: string): Promise<InstrumentContent | null> {
  // Asked beside the band's figures, so that the page is laid out with it.
  const next = instrumentEvents(`central-bank:${slug}`, null, 'meetings'), found = await findBank(slug)
  if (!found) return findBeingBuilt('central-bank', slug)
  const { id, name, study, late } = found, tab = (key: string) => ({ id, name, page: instrumentHref('central-bank', slug, key) })
  const due = await inHand(next), labelsOf = (came: Awaited<typeof next>): Record<string, string> => (came.state === 'ready' && haveMeetings(came.data) ? { 'rate-changes': 'Decisions' } : {})
  return {
    ...(due ? { labels: labelsOf(due) } : { laterLabels: next.then(labelsOf) }),
    identity: { kind: 'central-bank', name, code: null, line: study?.line ?? 'Central bank', value: study?.value ?? null, change: study?.change ?? null, follows: 'tab', late },
    says: () => ({ option: null, study: bankStudy(id) }),
    tabs: tabsOfKind(BEING_BUILT['central-bank'], name, {
      // The name of a tab is of today; the day of the next meeting, of the day the page is read on.
      overview: ({ known }) => CentralBankOverview({ ...tab('overview'), label: study?.label ?? 'Policy rate', coming: known ? { events: instrumentEvents(id, known, 'meetings') } : { events: next, here: due } }),
      'rate-changes': ({ known = null }) => CentralBankRateChanges({ ...tab('rate-changes'), known }),
      path: ({ known = null }) => CentralBankPath({ ...tab('path'), known }),
    }),
  }
}

const source: InstrumentSource = { kind: 'central-bank', find, code: <TabCode /> }
export default source
