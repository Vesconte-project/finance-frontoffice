/*
 * What each plan opens, and how it is said: the one list for the plans page. Every line comes from the
 * code that decides it:
 *  - years of statements, pages a day: finance-backend `app/market_policy.json`
 *  - rankings, map tools, export: finance-backend `app/platform_features.py` and `app/platform_plans.py`
 *  - weeks of the map: finance-backend `app/atlas_weekly.py`
 *  - models a day: finance-backend `app/platform_plans.py`. The Model Lab is open to the team only, and
 *    Free opens nothing in it.
 * The prices are the founder's decision; no code holds them. Pro and Premium are not on sale.
 * Do not add a line that no code opens.
 */
export type PlanId = 'free' | 'pro' | 'premium'

/** One line of a box. `lead` is the part that decides, set in a stronger weight. */
export type PlanLine = Readonly<{ lead: string; rest?: string }>

export type PlanBox = Readonly<{
  id: PlanId
  name: string
  forWhom: string
  price: string
  /** "a month", or nothing for Free. */
  period?: string
  /** What it takes from the plan below. */
  everythingIn?: string
  lines: readonly PlanLine[]
  note?: string
}>

/** Who is reading. `unknown`: signed in, and the plan could not be read. `internal`: the team. */
export type ReaderPlan = 'visitor' | PlanId | 'internal' | 'unknown'

export const YOUR_PLAN = 'Your plan'
export const INTERNAL_NOTE = 'Your plan is Internal. It opens everything in Pro and Premium.'
export const READ_FAQ = 'Read the FAQ'

export const PAGE_TITLE = 'Plans'
export const CREATE_ACCOUNT = 'Create account'
export const NOT_ON_SALE = 'Not on sale yet'

export const PLAN_BOXES: readonly PlanBox[] = [
  {
    id: 'free',
    name: 'Free',
    forWhom: 'To look up and follow companies',
    price: '€0',
    lines: [
      { lead: 'Company and fund', rest: 'pages' },
      { lead: '5 years', rest: 'of company statements' },
      { lead: 'This week’s', rest: 'Correlation map' },
      { lead: 'Rankings', rest: 'you build yourself' },
      { lead: 'A watchlist', rest: 'of the companies you follow' },
    ],
  },
  {
    id: 'pro',
    name: 'Pro',
    forWhom: 'To study companies over many years',
    price: '€3.99',
    period: 'a month',
    everythingIn: 'Everything in Free, plus:',
    lines: [
      { lead: 'All years', rest: 'of company statements' },
      { lead: '52 weeks', rest: 'of the Correlation map, and its tools' },
      { lead: 'Top 25', rest: 'in each of three rankings' },
      { lead: 'CSV files', rest: 'of prices and statements' },
    ],
  },
  {
    id: 'premium',
    name: 'Premium',
    forWhom: 'To test more ideas in the Model Lab',
    price: '€9.99',
    period: 'a month',
    everythingIn: 'Everything in Pro. When the Model Lab opens:',
    lines: [{ lead: '5 models', rest: 'running every day. Pro has 3.' }],
    note: 'The Model Lab tests ideas on past prices. Until it opens, Premium opens the same as Pro.',
  },
]

/** `true`: open. `null`: not in this plan. Text: how much of it. */
export type Cell = string | true | null

export type CompareRow = Readonly<{ label: string; note?: string; visitor: Cell; free: Cell; pro: Cell; premium: Cell }>
export type CompareGroup = Readonly<{ title: string; status?: string; rows: readonly CompareRow[] }>

export const COMPARE_TITLE = 'Compare plans'
/** What a tick and a dash say to a screen reader. */
export const INCLUDED = 'Included'
export const NOT_INCLUDED = 'Not included'
export const COMPARE_COLUMNS = { visitor: 'No account', free: 'Free', pro: 'Pro', premium: 'Premium' } as const

export const COMPARE: readonly CompareGroup[] = [
  {
    title: 'Companies',
    rows: [
      { label: 'Company and fund pages', visitor: true, free: true, pro: true, premium: true },
      { label: 'Company statements', visitor: '2 years', free: '5 years', pro: 'All years', premium: 'All years' },
      { label: 'Company and fund pages a day', visitor: '150', free: '400', pro: '2,000', premium: '2,000' },
      { label: 'Watchlist', visitor: null, free: true, pro: true, premium: true },
      { label: 'CSV files', note: 'A year of daily prices, or one statement', visitor: null, free: null, pro: true, premium: true },
    ],
  },
  {
    title: 'Rankings',
    rows: [
      { label: 'A ranking you build', visitor: true, free: true, pro: true, premium: true },
      { label: 'Weekly top 10 in one sector', visitor: true, free: true, pro: true, premium: true },
      { label: 'Long term, Income and Short term', visitor: null, free: null, pro: 'Top 25', premium: 'Top 25' },
    ],
  },
  {
    title: 'Correlation map',
    rows: [
      { label: 'Which companies move together', visitor: 'By region', free: 'This week', pro: '52 weeks', premium: '52 weeks' },
      { label: 'Map tools', note: 'Compare companies, test a link, make groups and notes', visitor: null, free: null, pro: true, premium: true },
    ],
  },
  {
    title: 'Model Lab',
    status: 'Not open yet',
    rows: [{ label: 'Models running every day', visitor: null, free: null, pro: '3', premium: '5' }],
  },
]
