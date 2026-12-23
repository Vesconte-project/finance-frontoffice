import Link from 'next/link'
import AvailTag from '@/components/model-lab/frame/AvailTag'
import BlockFrame from '@/components/model-lab/frame/BlockFrame'
import PhoneParts from '@/components/model-lab/phone/PhoneParts'
import { LOCKED_STRUCTURE } from '@/lib/model-lab/frame'
import { onPhone, phonePart } from '@/lib/model-lab/phone'
import PageFrame from '@/components/model-lab/frame/PageFrame'
import Problem from '@/components/model-lab/Problem'
import { Afterwards, Agreement, FeatureBars, Learned, Luck, TodayRanked, WeightsBars } from '@/components/model-lab/ratings/RatingsCharts'
import ParamSwitch from '@/components/model-lab/ratings/RatingsControls'
import BeingBuilt, { BeingBuiltBadge, BeingBuiltCell } from '@/components/ui/BeingBuilt'
import { buttonClass } from '@/components/ui/Button'
import StatePrompt from '@/components/ui/StatePrompt'
import { formatFullDay } from '@/lib/format-date'
import { capabilityTag } from '@/lib/model-lab/capabilities'
import { labContext, load } from '@/lib/model-lab/context'
import { LAB_NAV, labHref } from '@/lib/model-lab/ia'
import { stocksLabel } from '@/lib/model-lab/lab-home'
import { COMPARISON_NOT_SERVED, RATINGS_NOT_SERVED, WINDOWS, WINDOW_NAME, isRatingKey, ratingName, type RatingKey, type RatingsWindow } from '@/lib/model-lab/ratings'
import { cn } from '@/lib/utils'
import { surfaceMetadata } from '@/lib/surface-access'

export async function generateMetadata() {
  return surfaceMetadata('/lab/models/ratings', { title: 'Ratings vs models' })
}
export const dynamic = 'force-dynamic'

/** The board's three ratings, in its order. */
const SHOWN: readonly RatingKey[] = ['longTerm', 'research', 'shortTerm']

/** The page's parts on a phone, one at a time (FV-35). */
const PARTS = ['ranked', 'afterwards', 'time'] as const
const PART_NAME = { ranked: 'Today', afterwards: 'Afterwards', time: 'Over time' } as const

/*
 * Ratings vs models (round-3 RatingsVsModels): one of our ratings beside one of the viewer's
 * beat-a-benchmark models, on the model's own stocks. No part is served yet (`ratings.ts`):
 * production draws every chart as "Being built" at its board size; the fixtures fill them with
 * made-up facts so the design can be seen (founder: "production never invents data").
 */
export default async function RatingsVsModelsPage({ searchParams }: { searchParams: Promise<{ model?: string | string[]; rating?: string | string[]; window?: string | string[]; part?: string | string[] }> }) {
  const { source, viewer } = await labContext()
  const params = await searchParams
  const rating: RatingKey = isRatingKey(params.rating) && SHOWN.includes(params.rating) ? params.rating : 'longTerm'
  const window: RatingsWindow = params.window === '3m' ? '3m' : '10d'
  const part = phonePart(PARTS, params.part)
  // Main serves the luck parts on the internal plan only (`model_lab_plan_gate.py` `MINIMUM_PLAN['luck']`).
  const luckOpen = viewer.plan === 'internal'
  const path = { steps: [{ label: LAB_NAV.models, href: labHref.models() }, { label: 'Ratings vs models' }] }
  const [models, caps, ratings, join] = await Promise.all([load(() => source.listModels()), load(() => source.capabilities()), load(() => source.ratings()), load(() => source.panelJoin())])
  if (!models.ok) {
    if (models.error.code === 'forbidden') {
      return (
        <PageFrame title="Ratings vs models" path={path}>
          <StatePrompt id="lab.models.locked" actions={(c) => <Link href={labHref.home()} className={buttonClass({ size: 'sm' })}>{c.primary}</Link>} />
        </PageFrame>
      )
    }
    return <Problem error={models.error} back={{ href: labHref.models(), label: LAB_NAV.models }} />
  }
  const beat = models.data.filter((m) => m.job === 'beat').slice(0, 3)
  const model = beat.find((m) => m.id === params.model) ?? beat[0] ?? null
  const ratingJob = caps.ok ? caps.data.jobs.find((j) => j.id === 'rating') : undefined
  const tag = ratingJob ? capabilityTag(ratingJob.availability, viewer) : null
  const name = ratingName(rating)
  if (!model) {
    return (
      <PageFrame title="Ratings vs models" path={path}>
        <StatePrompt id="lab.models.empty" actions={(c) => <Link href={labHref.newThesis()} className={buttonClass({ size: 'sm' })}>{c.primary}</Link>} />
      </PageFrame>
    )
  }
  const comparison = await load(() => source.ratingsComparison(model.id, rating, window))
  const c = comparison.ok ? comparison.data : COMPARISON_NOT_SERVED
  const weights = (ratings.ok ? ratings.data : RATINGS_NOT_SERVED).ratings.find((r) => r.key === rating)?.weights ?? null
  const joined = join.ok && join.data.state === 'available' ? join.data.models.find((m) => m.id === model.id) : undefined
  const stocks = joined?.stocks ? stocksLabel(joined.stocks.assets) : null
  const short = (s: string) => (s.length > 30 ? `${s.slice(0, 29)}…` : s)
  // Two models can share a statement (two keeps of one thesis): the variant tells them apart.
  const shared = new Set(beat.filter((m, i) => beat.findIndex((o) => o.statement === m.statement) !== i).map((m) => m.statement))
  const option = (m: (typeof beat)[number]) => (shared.has(m.statement) ? `${short(m.statement).slice(0, 24)}… · ${m.variantId}` : short(m.statement))

  return (
    <PageFrame
      title="Ratings vs models"
      path={path}
      actions={
        <span className="flex items-center gap-3">
          {c.dataTo ? <span className="inline-flex h-6 items-center font-mono text-[13px] text-content-secondary" data-board-element="ratings.data-stamp">● Data to {formatFullDay(c.dataTo)}</span> : <BeingBuiltCell subject="Data to" width={176} height={24} element="ratings.data-stamp" />}
          {tag ? <AvailTag tag={tag.tag} reason={tag.reason} /> : null}
        </span>
      }
    >
      <div className="space-y-10">
        <PhoneParts parts={PARTS} labels={PART_NAME} value={part} ariaLabel="Part of the page" />
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <span className="flex items-center gap-3 max-md:flex-col max-md:items-start max-md:gap-1.5"><span className="text-caption text-content-muted">Rating</span><ParamSwitch param="rating" options={SHOWN} labels={Object.fromEntries(SHOWN.map((k) => [k, ratingName(k)]))} value={rating} ariaLabel="Rating" /></span>
          {beat.length > 1 ? (
            <>
              <span className="flex items-center gap-3 max-md:hidden"><span className="text-caption text-content-muted">Beside, beat a benchmark</span><ParamSwitch param="model" options={beat.map((m) => m.id)} labels={Object.fromEntries(beat.map((m) => [m.id, option(m)]))} titles={Object.fromEntries(beat.map((m) => [m.id, m.statement]))} value={model.id} ariaLabel="Model" /></span>
              {/* A phone has no room for the statements side by side: the models are numbered, and the chosen one is named below. */}
              <span className="flex flex-col items-start gap-1.5 md:hidden">
                <span className="text-caption text-content-muted">Beside, beat a benchmark</span>
                <ParamSwitch param="model" options={beat.map((m) => m.id)} labels={Object.fromEntries(beat.map((m, i) => [m.id, `Model ${i + 1}`]))} titles={Object.fromEntries(beat.map((m) => [m.id, m.statement]))} value={model.id} ariaLabel="Model" />
                <span className="text-caption text-content-primary">{model.statement} · {model.variantId}</span>
              </span>
            </>
          ) : (
            <span className="text-caption text-content-muted">Beside <span className="text-content-primary">{short(model.statement)}</span></span>
          )}
          {stocks ? (
            <span className="flex items-center gap-2 text-caption text-content-muted">
              <span className="rounded-[3px] border border-[var(--line)] px-1.5 font-mono text-[12px]">{stocks}</span>
              the model’s own stocks
            </span>
          ) : null}
        </div>

        <div className={cn('grid grid-cols-1 items-start gap-10 lg:grid-cols-[minmax(0,824fr)_minmax(0,320fr)]', onPhone(part === 'ranked'))}>
          <Block title="Today, ranked" aside={c.ranked ? <span className="text-caption text-content-muted">Bold: 3 or more places apart</span> : null}>
            {c.ranked ? <TodayRanked stocks={c.ranked} rating={name} model={model.statement} /> : <BeingBuilt size="chart" height={340} element="ratings.today-ranked" className="max-w-[780px]">The model’s stocks ranked by {name} and by the model, side by side.</BeingBuilt>}
          </Block>
          <Block title="How each one reads">
            <div className="space-y-6" data-board-element="ratings.how-reads">
              <div>
                <p className="flex justify-between text-[15px] text-content-primary"><span>{name}</span>{weights ? <span className="text-caption text-content-muted">Fixed weights</span> : null}</p>
                <div className="mt-2">{weights ? <WeightsBars weights={weights} /> : <BeingBuiltCell subject={`${name} weights`} height={96} />}</div>
              </div>
              <div className="border-t border-[var(--line)] pt-5">
                <p className="flex justify-between gap-3 text-[15px] text-content-primary"><span className="truncate" title={model.statement}>{model.statement}</span>{c.features ? <span className="shrink-0 text-caption text-content-muted">Learned</span> : null}</p>
                <div className="mt-2">{c.features ? <FeatureBars features={c.features} /> : <BeingBuiltCell subject="The model’s heaviest features" height={150} />}</div>
              </div>
            </div>
          </Block>
        </div>

        <div className={cn('grid grid-cols-1 items-start gap-10 lg:grid-cols-[minmax(0,724fr)_minmax(0,420fr)]', onPhone(part === 'afterwards'))}>
          <Block title="Who was right afterwards" aside={c.afterwards ? <ParamSwitch param="window" options={WINDOWS} labels={WINDOW_NAME} value={window} ariaLabel="Afterwards" /> : null}>
            {c.afterwards ? <Afterwards data={c.afterwards} rating={name} /> : <BeingBuilt size="chart" height={300} element="ratings.afterwards">When each one liked a stock, how it did against the stocks’ average.</BeingBuilt>}
          </Block>
          {luckOpen ? (
            <Block title="More than luck?" aside={c.luck ? <span className="text-caption text-content-muted">{WINDOW_NAME[window]}</span> : null}>
              {c.luck ? <Luck data={c.luck} rating={name} model={short(model.statement)} /> : <BeingBuilt size="chart" height={240} element="ratings.luck">Where they disagreed, how often each was right, against chance.</BeingBuilt>}
              <p className="mt-3 flex items-center gap-2 text-caption text-content-muted">{name} has no set horizon <AvailTag tag="Needs a decision" reason="Which horizon a rating is judged over is still being decided." /></p>
            </Block>
          ) : (
            // Below the internal plan: the block at full size, its rows without values, nothing requested for it.
            <div className="min-w-0" data-board-element="ratings.luck" data-luck-locked="">
              <BlockFrame title="More than luck?" state="locked" plan="internal" structure={LOCKED_STRUCTURE['ratings.luck']} reason="Served on the internal plan only." />
            </div>
          )}
        </div>

        <div className={cn('grid grid-cols-1 items-start gap-10 lg:grid-cols-[minmax(0,824fr)_minmax(0,320fr)]', onPhone(part === 'time'))}>
          <Block title="Agreement over time" aside={c.agreement ? <span className="text-caption text-content-muted">Monthly, −1 to +1</span> : null}>
            {c.agreement ? <Agreement data={c.agreement} /> : <BeingBuilt size="chart" height={230} element="ratings.agreement" className="max-w-[780px]">How closely the two rankings agreed, month by month.</BeingBuilt>}
          </Block>
          <Block title="Learn the weights" aside={c.learned ? <span className="text-caption text-content-muted">Fitted to returns on test days</span> : null}>
            {c.learned ? <Learned rows={c.learned} /> : <BeingBuilt size="chart" height={250} element="ratings.learned" className="max-w-[300px]">{name}’s parts, with weights fitted to past returns beside ours.</BeingBuilt>}
            <span className="mt-4 flex items-center gap-2.5">
              <button type="button" disabled className={cn(buttonClass({ variant: 'secondary', size: 'sm' }), 'opacity-60')}>Test the weights</button>
              <BeingBuiltBadge />
            </span>
          </Block>
        </div>
      </div>
    </PageFrame>
  )
}

function Block({ title, aside, children }: { title: string; aside?: React.ReactNode; children: React.ReactNode }) {
  const id = `rvm-${title.toLowerCase().replace(/[^a-z]+/g, '-')}`
  return (
    <section aria-labelledby={id} className="min-w-0 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id={id} className="text-[20px] font-medium text-content-primary">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  )
}
