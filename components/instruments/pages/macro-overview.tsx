import { Chapter } from '@/components/instruments/BeingBuiltPage'
import { Overview } from '@/components/instruments/tabs/macro'
import { ownChapters } from '@/lib/instruments/being-built'
import { inHand } from '@/lib/instruments/events-source'
import type { MacroTab } from '@/lib/instruments/indicator'
import { indicatorCountries, indicatorLinks, indicatorReleases, indicatorStudy } from '@/lib/instruments/indicator-source'
import { timesOf } from '@/lib/instruments/times-source'

export default async function MacroOverview({ id, slug, on, releases, ...at }: MacroTab & { slug: string; /** Whether its releases have a tab of their own. */ releases: boolean | Promise<boolean> }) {
  // What happened since is not of a past day: the falls and the periods are of today's page alone.
  const links = indicatorLinks(id), times = on === null ? timesOf('macro', id) : null, timesHere = times && await inHand(times), [own] = ownChapters('macro', slug)
  return (
    <Overview
      {...at}
      study={indicatorStudy(id, on)} releases={indicatorReleases(id, on)} countries={indicatorCountries(id, on)} links={links}
      tab={releases}
      times={times && { times, here: timesHere }}
      waits={own && { title: own.title!, place: <Chapter chapter={own} name={at.name} /> }}
    />
  )
}
