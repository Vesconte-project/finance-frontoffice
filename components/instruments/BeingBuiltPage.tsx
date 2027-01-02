import { Suspense, type CSSProperties, type ReactNode } from 'react'
import ChapterPair from '@/components/instruments/ChapterPair'
import InstrumentPage from '@/components/instruments/InstrumentPage'
import { InstrumentLoading } from '@/components/instruments/InstrumentTabs'
import PanelPair from '@/components/instruments/PanelPair'
import ResearchChapter from '@/components/stocks/research/ResearchChapter'
import BeingBuilt, { BeingBuiltBadge } from '@/components/ui/BeingBuilt'
import { builtTabs, isChapter, named, type BeingBuiltKind, type BuiltChapter, type BuiltPanel, type BuiltTab } from '@/lib/instruments/being-built'
import { inHand } from '@/lib/instruments/events-source'
import { listedPage } from '@/lib/instruments/listed-page'
import type { InstrumentContent, InstrumentSource, TabDraw } from '@/lib/instruments/page'
import styles from './BeingBuiltPage.module.css'

/** One block's place. `title` is left out where the chapter over it has the same. */
export function Place({ panel, name, heading = 'h3', title = true, real }: { panel: BuiltPanel; name: string; heading?: 'h2' | 'h3'; title?: boolean; real?: RealBlock }) {
  const waiting = (
    <div className={styles.place} data-low={panel.low} style={{ '--phone': `${panel.height.phone}px`, '--wide': `${panel.height.wide}px` } as CSSProperties}>
      <BeingBuilt label={title ? named(panel.title, name) : undefined} headingLevel={heading}>
        {panel.says}
      </BeingBuilt>
    </div>
  )
  return real ? <div className={styles.real}>{real(waiting)}</div> : waiting
}

function Places({ panels, place, name, heading, inside, blocks }: Pick<BuiltChapter, 'panels' | 'place'> & { name: string; heading: 'h2' | 'h3'; inside: boolean; blocks: Readonly<Record<string, RealBlock>> }) {
  const drawn = panels.map((panel) => <Place key={panel.title} panel={panel} name={name} heading={heading} real={blocks[panel.title]} />)
  if (panels.length === 1) return drawn
  if (place === 'column') return <div className={styles.places} data-place={place}>{drawn}</div>
  return <PanelPair inside={inside} wide={place === 'first-wide' ? 'first' : place === 'last-wide' ? 'last' : undefined}>{drawn}</PanelPair>
}

/** A block with figures, given the place that waits: it draws that instead when its answer has nothing for it. */
export type RealBlock = (waiting: ReactNode) => ReactNode
/**
 * A chapter with figures. `whole` draws it all, heading included, and is given the place of its card, itself as it waits, for figures that are still to come, and the place alone of its blocks. Else `blocks`
 * has the ones that are real, by title, and the others wait where they are; one block alone has its chapter's title.
 */
export type RealChapter = { whole: (card: ReactNode, waiting: ReactNode, place: ReactNode) => ReactNode } | {
  /** Its heading, where an answer that comes after the page can still change it. */
  heading?: ReactNode
  /** The chapter's own controls. */
  actions?: ReactNode
  /** The colour of its measure. */
  measure?: string
  blocks: Readonly<Record<string, RealBlock>>
}
/** By chapter. `lead` and `rail` are the blocks of a tab that stand in no chapter. */
export type RealBlocks = Readonly<Record<string, RealChapter>>

const NONE: Readonly<Record<string, RealBlock>> = {}
/** The real blocks of a place. A title that is not there would leave its block waiting for ever, unseen. */
function blocksIn(id: string, real: RealChapter | undefined, titles: readonly string[]): Readonly<Record<string, RealBlock>> {
  const blocks = real && 'blocks' in real ? real.blocks : NONE
  for (const title of Object.keys(blocks)) if (!titles.includes(title)) throw new Error(`No block «${title}» in «${id}»`)
  return blocks
}

/** One chapter in its place: of a tab drawn whole from its description, or by itself after blocks with figures. */
export function Chapter({ chapter, name, real }: { chapter: BuiltChapter; name: string; real?: RealChapter }) {
  const { id, title, panels, place, aside } = chapter, card = aside ? <Place panel={aside} name={name} /> : undefined
  const whole = real && 'whole' in real ? real.whole : null, some = real && 'blocks' in real ? real : undefined
  if (whole) return whole(card, <Chapter chapter={chapter} name={name} />, <Places panels={panels} place={place} name={name} heading="h3" inside blocks={NONE} />)
  const blocks = blocksIn(id, some, panels.map((panel) => panel.title))
  if (!title) return <Places panels={panels} place={place} name={name} heading="h2" inside={false} blocks={blocks} />
  return (
    <ResearchChapter id={id} label={named(title, name)} heading={some?.heading} aside={card} actions={some?.actions} measure={some?.measure}>
      {panels.length === 1 ? <Place panel={panels[0]} name={name} title={false} real={blocks[panels[0].title]} /> : <Places panels={panels} place={place} name={name} heading="h3" inside blocks={blocks} />}
    </ResearchChapter>
  )
}

/**
 * A tab drawn from its description (`lib/instruments/being-built.ts`): each block in its place, real where `real` has it,
 * else saying what the reader will see. Every kind goes from the one to the other here. `/countries` draws its own.
 * A place is low, and as tall as a real block beside it. A chapter whose real blocks all draw nothing, as over the
 * reader's limit, is not on the page.
 *
 * Usage: `<BeingBuiltTab tab={tab} name={name} real={{ pay: { blocks: { 'Change in yields': () => <Changes … /> } } }} foot={<Sources … />} />`
 */
export function BeingBuiltTab({ tab: { lead, rail, chapters }, name, real = {}, foot }: { tab: BuiltTab; name: string; real?: RealBlocks; /** The tab's last line: who published the figures. */ foot?: ReactNode }) {
  const ids = [...(isChapter(lead) ? [lead.id] : ['lead']), ...(rail ? ['rail'] : []), ...chapters.flat().map(({ id }) => id)]
  for (const id of Object.keys(real)) if (!ids.includes(id)) throw new Error(`No chapter «${id}» on this tab`)
  const drawn = (chapter: BuiltChapter) => <Chapter key={chapter.id} chapter={chapter} name={name} real={real[chapter.id]} />
  return (
    <div className={styles.tab} data-mixed={Object.keys(real).length ? 'true' : undefined}>
      <InstrumentPage
        lead={isChapter(lead) ? drawn(lead) : <Places panels={lead} name={name} heading="h2" inside={false} blocks={blocksIn('lead', real.lead, lead.map((panel) => panel.title))} />}
        rail={rail ? <Place panel={rail} name={name} heading="h2" real={blocksIn('rail', real.rail, [rail.title])[rail.title]} /> : undefined}
        foot={foot}
      >
        {chapters.map((entry): ReactNode => ('id' in entry ? drawn(entry) : <ChapterPair key={entry[0].id}>{entry.map(drawn)}</ChapterPair>))}
      </InstrumentPage>
    </div>
  )
}

/**
 * The tabs of a page, from their descriptions and in their order: each as its file `pages/<kind>-<tab>.tsx` draws it (`own`), and one
 * without a file says what it will show.
 */
export function tabsOfKind(tabs: Readonly<Record<string, BuiltTab>>, name: string, own: Readonly<Record<string, TabDraw>> = {}): Readonly<Record<string, TabDraw>> {
  for (const key of Object.keys(own)) if (!Object.hasOwn(tabs, key)) throw new Error(`No tab «${key}» on this page`)
  return Object.fromEntries(Object.entries(tabs).map(([key, tab]) => [key, own[key] ?? (() => <BeingBuiltTab tab={tab} name={name} />)]))
}

/** What is on its way, in the `Suspense` that keeps its room. */
export const Late = ({ drawn }: { drawn: Promise<ReactNode> }) => drawn

/**
 * A tab whose first answer decides what is on it: at once when that is here, else whole behind the site's loading, so that nothing
 * being read moves. The band and its figures do not wait for it.
 */
export async function whole(drawn: Promise<ReactNode>): Promise<ReactNode> {
  return await inHand(drawn) ?? <Suspense fallback={<div className={styles.awaited}><InstrumentLoading /></div>}><Late drawn={drawn} /></Suspense>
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
    tabs: tabsOfKind(builtTabs(kind, slug), name),
    mark: <BeingBuiltBadge />,
    description: `${name}: this page is being built.`,
  }
}

/** What a file in `pages/` exports until its kind has figures. */
export const beingBuiltSource = (kind: BeingBuiltKind): InstrumentSource => ({ kind, find: (slug) => findBeingBuilt(kind, slug) })
