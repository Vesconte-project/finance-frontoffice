import Link from 'next/link'
import AvailTag from '@/components/model-lab/frame/AvailTag'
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

export const metadata = { title: 'Ratings vs models' }
export const dynamic = 'force-dynamic'

/** The board's three ratings, in its order. */
const SHOWN: readonly RatingKey[] = ['longTerm', 'research', 'shortTerm']

/*
 * Ratings vs models (round-3 RatingsVsModels): one of our ratings beside one of the viewer's
 * beat-a-benchmark models, on the model's own stocks. No part is served yet (`ratings.ts`):
 * production draws every chart as "Being built" at its board size; the fixtures fill them with
 * made-up facts so the design can be seen (founder: "production never invents data").
 */
export default async function RatingsVsModelsPage({ searchParams }: { searchParams: Promise<{ model?: string | string[]; rating?: string | string[]; window?: string | string[] }> }) {
  const { source, viewer } = await labContext()
  const params = await searchParams
  const rating: RatingKey = isRatingKey(params.rating) && SHOWN.includes(params.rating) ? params.rating : 'longTerm'
  const window: RatingsWindow = params.window === '3m' ? '3m' : '10d'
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
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <span className="flex items-center gap-3"><span className="text-caption text-content-muted">Rating</span><ParamSwitch param="rating" options={SHOWN} labels={Object.fromEntries(SHOWN.map((k) => [k, ratingName(k)]))} value={rating} ariaLabel="Rating" /></span>
          {beat.length > 1 ? (
            <span className="flex items-center gap-3"><span className="text-caption text-content-muted">Beside, beat a benchmark</span><ParamSwitch param="model" options={beat.map((m) => m.id)} labels={Object.fromEntries(beat.map((m) => [m.id, short(m.statement)]))} titles={Object.fromEntries(beat.map((m) => [m.id, m.statement]))} value={model.id} ariaLabel="Model" /></span>
          ) : (
            <span className="text-caption text-content-muted">Beside <span className="text-content-primary">{short(model.statement)}</span></span>
          )}
          <span className="flex items-center gap-2 text-caption text-content-muted">
            {stocks ? <span className="rounded-[3px] border border-[var(--line)] px-1.5 font-mono text-[12px]">{stocks}</span> : null}
            the model’s own stocks
          </span>
        </div>

        <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,824fr)_minmax(0,320fr)]">
          <Block title="Today, ranked" aside={<span className="text-caption text-content-muted">Bold: 3 or more places apart</span>}>
            {c.ranked ? <TodayRanked stocks={c.ranked} rating={name} model={model.statement} /> : <BeingBuilt size="chart" height={340} element="ratings.today-ranked">The model’s stocks ranked by {name} and by the model, side by side.</BeingBuilt>}
          </Block>
          <Block title="How each one reads">
            <div className="space-y-6" data-board-element="ratings.how-reads">
              <div>
                <p className="flex justify-between text-[15px] text-content-primary"><span>{name}</span><span className="text-caption text-content-muted">Fixed weights</span></p>
                <div className="mt-2">{weights ? <WeightsBars weights={weights} /> : <BeingBuiltCell subject={`${name} weights`} height={96} />}</div>
              </div>
              <div className="border-t border-[var(--line)] pt-5">
                <p className="flex justify-between gap-3 text-[15px] text-content-primary"><span className="truncate" title={model.statement}>{model.statement}</span><span className="shrink-0 text-caption text-content-muted">Learned</span></p>
                <div className="mt-2">{c.features ? <FeatureBars features={c.features} /> : <BeingBuiltCell subject="The model’s heaviest features" height={150} />}</div>
              </div>
            </div>
          </Block>
        </div>

        <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,724fr)_minmax(0,420fr)]">
          <Block title="Who was right afterwards" aside={<ParamSwitch param="window" options={WINDOWS} labels={WINDOW_NAME} value={window} ariaLabel="Afterwards" />}>
            {c.afterwards ? <Afterwards data={c.afterwards} rating={name} /> : <BeingBuilt size="chart" height={300} element="ratings.afterwards">When each one liked a stock, how it did against the stocks’ average.</BeingBuilt>}
          </Block>
          <Block title="More than luck?" aside={<span className="text-caption text-content-muted">{WINDOW_NAME[window]}</span>}>
            {c.luck ? <Luck data={c.luck} rating={name} model={short(model.statement)} /> : <BeingBuilt size="chart" height={240} element="ratings.luck">Where they disagreed, how often each was right, against chance.</BeingBuilt>}
            <p className="mt-3 flex items-center gap-2 text-caption text-content-muted">{name} has no set horizon <AvailTag tag="Needs a decision" reason="Which horizon a rating is judged over is still being decided." /></p>
          </Block>
        </div>

        <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,824fr)_minmax(0,320fr)]">
          <Block title="Agreement over time" aside={<span className="text-caption text-content-muted">Monthly, −1 to +1</span>}>
            {c.agreement ? <Agreement data={c.agreement} /> : <BeingBuilt size="chart" height={230} element="ratings.agreement">How closely the two rankings agreed, month by month.</BeingBuilt>}
          </Block>
          <Block title="Learn the weights" aside={<span className="text-caption text-content-muted">Fitted to returns on test days</span>}>
            {c.learned ? <Learned rows={c.learned} /> : <BeingBuilt size="chart" height={250} element="ratings.learned">{name}’s parts, with weights fitted to past returns beside ours.</BeingBuilt>}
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
