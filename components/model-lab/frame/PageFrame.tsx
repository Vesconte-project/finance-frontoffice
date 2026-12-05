import type { AvailabilityTag } from '@/lib/model-lab/availability'
import { PAGE_MAX_HEIGHT } from '@/lib/model-lab/frame'
import { cn } from '@/lib/utils'
import { labHref } from '@/lib/model-lab/ia'
import LabPath, { LabEyebrow, type PathStep } from '../LabPath'
import { PageTitle } from '../ui'
import AvailTag from './AvailTag'

/**
 * One Lab page in the round-1 page system (FV-35): where it sits (a `LabPath` breadcrumb, or
 * the "Model Lab" eyebrow when `path` is absent; there is no Lab-wide tab row, FV-32), its title (four words at
 * most, no lede), the thesis sentence when there is one, an optional tab row, then ONE
 * body, beside a step rail when the page is a sequence. A page is one screen plus at most
 * one fold (`PAGE_MAX_HEIGHT`: 1800 px at 1440 wide, 1700 px at 390); longer content moves
 * to a step, a tab, a "show more" link or its own page, never further down.
 */
export default function PageFrame({
  title,
  path,
  actions,
  tag,
  sentence,
  tabs,
  rail,
  children,
  className,
}: {
  title: string
  /** Where the page sits below "Model Lab"; the last step is this page. Absent: the "Model Lab" eyebrow. */
  path?: Readonly<{ root?: PathStep; steps: readonly PathStep[] }>
  /** The title row's actions: the page's one primary action, a balance. */
  actions?: React.ReactNode
  /** The availability of the whole page, beside the title. */
  tag?: Readonly<{ tag: AvailabilityTag; reason?: string | null }>
  /** The thesis sentence, the one exception to the sentence budget. */
  sentence?: React.ReactNode
  /** A `LabTabs` row. */
  tabs?: React.ReactNode
  /** A `StepRail`; the body then sits beside it. */
  rail?: React.ReactNode
  children: React.ReactNode
  className?: string
}) {
  return (
    <div className={cn('min-w-0 space-y-6', className)} data-page-frame="" data-max-height={PAGE_MAX_HEIGHT.desktop}>
      <header className="min-w-0 space-y-3">
        {path ? <LabPath root={path.root} steps={path.steps} /> : <LabEyebrow href={labHref.home()} />}
        <PageTitle
          title={title}
          actions={tag || actions ? (
            <>
              {tag ? <AvailTag tag={tag.tag} reason={tag.reason} /> : null}
              {actions}
            </>
          ) : undefined}
        />
      </header>
      {sentence ? (
        <section aria-label="Your thesis" className="rounded-md border border-[var(--line)] bg-[var(--surface)] px-5 py-4 sm:px-7">
          <p className="sentence text-lg leading-relaxed text-content-primary sm:text-2xl">{sentence}</p>
        </section>
      ) : null}
      {tabs}
      {rail ? (
        <div className="grid min-w-0 gap-6 lg:grid-cols-[15rem_minmax(0,1fr)] lg:items-start">
          {rail}
          <div className="min-w-0">{children}</div>
        </div>
      ) : (
        <div className="min-w-0">{children}</div>
      )}
    </div>
  )
}
