import type { CSSProperties, ReactNode } from 'react'
import ChapterPair from '@/components/instruments/ChapterPair'
import InstrumentPage from '@/components/instruments/InstrumentPage'
import PanelPair from '@/components/instruments/PanelPair'
import ResearchChapter from '@/components/stocks/research/ResearchChapter'
import BeingBuilt, { BeingBuiltBadge } from '@/components/ui/BeingBuilt'
import { BEING_BUILT, isChapter, named, type BeingBuiltKind, type BuiltChapter, type BuiltPanel, type BuiltTab } from '@/lib/instruments/being-built'
import { listedPage } from '@/lib/instruments/listed-page'
import type { InstrumentContent, InstrumentSource } from '@/lib/instruments/page'
import styles from './BeingBuiltPage.module.css'

/** One block's place. `title` is left out where the chapter over it has the same. */
function Place({ panel, name, heading = 'h3', title = true }: { panel: BuiltPanel; name: string; heading?: 'h2' | 'h3'; title?: boolean }) {
  return (
    <div className={styles.place} style={{ '--phone': `${panel.height.phone}px`, '--wide': `${panel.height.wide}px` } as CSSProperties}>
      <BeingBuilt label={title ? named(panel.title, name) : undefined} headingLevel={heading}>
        {panel.says}
      </BeingBuilt>
    </div>
  )
}

function Places({ panels, place, name, heading, inside }: Pick<BuiltChapter, 'panels' | 'place'> & { name: string; heading: 'h2' | 'h3'; inside: boolean }) {
  const drawn = panels.map((panel) => <Place key={panel.title} panel={panel} name={name} heading={heading} />)
  if (panels.length === 1) return drawn
  if (place === 'column' || place === 'first-tall') return <div className={styles.places} data-place={place}>{drawn}</div>
  return <PanelPair inside={inside} wide={place === 'first-wide' ? 'first' : place === 'last-wide' ? 'last' : undefined}>{drawn}</PanelPair>
}

function Chapter({ chapter, name }: { chapter: BuiltChapter; name: string }) {
  const { id, title, panels, place, aside } = chapter
  if (!title) return <Places panels={panels} place={place} name={name} heading="h2" inside={false} />
  return (
    <ResearchChapter id={id} label={named(title, name)} aside={aside ? <Place panel={aside} name={name} /> : undefined}>
      {panels.length === 1 ? <Place panel={panels[0]} name={name} title={false} /> : <Places panels={panels} place={place} name={name} heading="h3" inside />}
    </ResearchChapter>
  )
}

/**
 * A tab whose figures are not there yet: its blocks in their places, each saying what the reader will see
 * (`lib/instruments/being-built.ts`). `/countries` draws its own.
 */
export function BeingBuiltTab({ tab: { lead, rail, chapters }, name }: { tab: BuiltTab; name: string }) {
  return (
    <div className={styles.tab}>
      <InstrumentPage
        lead={isChapter(lead) ? <Chapter chapter={lead} name={name} /> : <Places panels={lead} name={name} heading="h2" inside={false} />}
        rail={rail ? <Place panel={rail} name={name} heading="h2" /> : undefined}
      >
        {chapters.map((entry): ReactNode => ('id' in entry
          ? <Chapter key={entry.id} chapter={entry} name={name} />
          : <ChapterPair key={entry[0].id}>{entry.map((chapter) => <Chapter key={chapter.id} chapter={chapter} name={name} />)}</ChapterPair>))}
      </InstrumentPage>
    </div>
  )
}

/**
 * The page of an instrument without figures: its name, what it is and its code are true, and every block says what it
 * will show. Null for a slug nobody knows. The `find` of a kind with figures asks this one about an instrument that has none.
 */
export async function findBeingBuilt(kind: BeingBuiltKind, slug: string): Promise<InstrumentContent | null> {
  const row = await listedPage(kind, slug)
  if (!row) return null
  const { name, code, line } = row
  return {
    // A country's code is how it is found, and its band has none.
    identity: { kind, name, code: kind === 'country' ? null : code, line, value: null, change: null },
    tabs: Object.fromEntries(Object.entries(BEING_BUILT[kind]).map(([key, tab]) => [key, () => <BeingBuiltTab tab={tab} name={name} />])),
    mark: <BeingBuiltBadge />,
    description: `${name}: this page is being built.`,
  }
}

/** What a file in `pages/` exports until its kind has figures. */
export const beingBuiltSource = (kind: BeingBuiltKind): InstrumentSource => ({ kind, find: (slug) => findBeingBuilt(kind, slug) })
