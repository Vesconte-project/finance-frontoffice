/**
 * Every word a state shows: invite, locked, error and empty, on each surface.
 *
 * `PromptPanel` is the only way to draw one of these states, and this catalog
 * is the only place its words live, so they can be read side by side and held
 * to the same budgets (`docs/design/design-system.md`, "States"). The budgets
 * and banned phrases are enforced by `tests/site-copy-lint.test.ts`.
 *
 * A title or description may name `{ticker}`, `{count}`, `{list}`, `{name}` (a
 * feature or range the reader picked) or `{wait}` ("in about 3 hours");
 * `stateCopy()` fills them.
 * Behaviour (where a button goes, what it retries) belongs to the caller; the
 * catalog only holds what the reader reads.
 *
 * The founder approved these words in the round-2 review of 2026-11-30.
 */
import { HISTORY_YEARS } from './statement-period'

/**
 * What kind of moment it is. Each status has its own glyph, colour and motion.
 * `warning` (2026-12-03): the block rendered, but a check on it does not hold, so
 * read its figures with that in mind. Ink, not red: nothing failed to load and
 * nothing is a loss. Inline, except the question asked in a dialog before an act. Most of
 * those acts cannot be taken back: opening the hold-out (`lab.run.holdout-confirm`,
 * 2026-12-04), proposing a model with consent and withdrawing it (`lab.model.*-confirm`,
 * F5.1), and an address, a way in, the other sessions or a key leaving the account
 * (`account.*-confirm`, 2026-12-22). Three can: blocking an AI app and allowing it again
 * (`account.connection.*-confirm`), which change at once what an app outside this site can
 * read, and deleting something of the Lab (`lab.delete-confirm`), which stands for 30 days.
 */
export type PromptStatus = 'invite' | 'locked' | 'error' | 'empty' | 'warning'

/**
 * Where the state is drawn. The trigger decides, not the mood:
 * - `dialog`: right after the reader did something that cannot complete;
 * - `page`: the whole route has nothing to show this reader;
 * - `inline`: one block could not render, the rest of the page still works;
 * - `overlay`: a block a plan unlocks, drawn as a blurred, made-up picture of
 *   itself under the panel (a ranking's rows). The picture is fake and built in
 *   the browser; the gated data never reaches this reader.
 */
export type PromptSurface = 'dialog' | 'page' | 'inline' | 'overlay'

export type StateCopy = {
  status: PromptStatus
  surface: PromptSurface
  /** 1–2 words: the category, repeated in words so colour is never the only cue. */
  statusLabel: string
  /** 2–6 words: what happened or what is missing, in the reader's words. */
  title: string
  /** At most one sentence of 14 words or fewer; leave it out if it adds nothing. */
  description?: string
  /** 1–3 words, a verb that says what happens. Left out only where there is nothing to press. */
  primary?: string
  /** At most one secondary action, 1–3 words. Never "Close" in a dialog: its ✕ closes it. */
  secondary?: string
  /**
   * The primary's words when its destination has nothing to show (a weekly ranking
   * that cannot be read): the button then opens the company search.
   */
  fallback?: string
  /**
   * What the reader can open for free instead, as one row under the panel's foot: locked
   * only. Its title may name `{sector}`; without a sector the row is left out.
   */
  offer?: { label: string; title: string }
  /** Small print under the actions, 5 words or fewer: invite and locked only. */
  note?: string
  /** Shown beside the glyph on a page without a ticker. */
  section?: string
  /**
   * 2–5 words that stand for status, title and description when the panel is drawn small
   * (its container under 17.5rem: a chart's locked stretch on a phone). Without it the
   * small panel keeps the status label and title. (FV, 2026-12-07)
   */
  short?: string
  /** Where the state appears, for review. Never shown. */
  where: string
}

const NUMBER_WORDS: Record<number, string> = { 1: 'one', 2: 'two', 3: 'three', 4: 'four', 5: 'five', 6: 'six', 7: 'seven', 8: 'eight', 9: 'nine', 10: 'ten' }
/** A free account's years of statements, in words, from the one plan-window definition. */
const FREE_YEARS_WORD = NUMBER_WORDS[HISTORY_YEARS.free] ?? String(HISTORY_YEARS.free)

export const STATE_COPY = {
  // Dialog: only right after a reader's action.
  'watchlist.save.signed-out': {
    status: 'invite',
    surface: 'dialog',
    statusLabel: 'Free account',
    title: 'Save {ticker} to your watchlist',
    primary: 'Create account',
    secondary: 'Sign in',
    note: 'No card, no trial.',
    where: 'Company page: the star, pressed while signed out',
  },
  'export.pro-only': {
    status: 'locked',
    surface: 'dialog',
    statusLabel: 'Pro feature',
    title: 'Export {ticker} to a spreadsheet',
    primary: 'See plans',
    secondary: 'Sign in',
    where: 'Company page: Export, pressed on a free account (Sign in only when signed out)',
  },
  'atlas.pro-only': {
    status: 'locked',
    surface: 'dialog',
    statusLabel: 'Pro feature',
    title: '{name} with Pro',
    primary: 'See plans',
    secondary: 'Sign in',
    where: 'Atlas: a Pro tool or layer, pressed without Pro (Sign in only when signed out)',
  },
  'watchlist.save.failed': {
    status: 'error',
    surface: 'dialog',
    statusLabel: 'Error',
    title: '{ticker} wasn’t saved',
    description: 'Your watchlist didn’t change.',
    primary: 'Try again',
    where: 'Company page: the star, when saving fails; /dashboard/watchlist: Undo, when it fails',
  },
  'watchlist.remove.failed': {
    status: 'error',
    surface: 'dialog',
    statusLabel: 'Error',
    title: '{ticker} wasn’t removed',
    description: 'Your watchlist didn’t change.',
    primary: 'Try again',
    where: 'Company page: the filled star, when removing fails; /dashboard/watchlist: Remove from watchlist, when it fails',
  },
  'account.billing.failed': {
    status: 'error',
    surface: 'dialog',
    statusLabel: 'Error',
    title: 'Billing didn’t open',
    description: 'Your plan didn’t change.',
    primary: 'Try again',
    where: '/account/plan: Manage billing, when the billing page fails to open',
  },
  'export.no-rows': {
    status: 'empty',
    surface: 'dialog',
    statusLabel: 'Empty',
    title: 'Nothing to export for {ticker}',
    primary: 'Close',
    where: 'Company page: Export, when the period has no figures',
  },
  'alerts.mark-read.failed': {
    status: 'error',
    surface: 'dialog',
    statusLabel: 'Error',
    title: 'Alerts weren’t marked read',
    description: 'They stay unread.',
    primary: 'Try again',
    where: '/alerts: Mark read or Mark all read, when it fails',
  },

  // Page: the whole route has nothing to show this reader.
  'watchlist.signed-out': {
    status: 'invite',
    surface: 'page',
    section: 'Watchlist',
    statusLabel: 'Free account',
    title: 'Sign in to see your watchlist',
    description: 'Save companies with the star on their page.',
    primary: 'Sign in',
    secondary: 'Create account',
    note: 'No card, no trial.',
    where: '/dashboard/watchlist, signed out',
  },
  'route.failed': {
    status: 'error',
    surface: 'page',
    statusLabel: 'Error',
    title: 'This page didn’t load',
    primary: 'Try again',
    secondary: 'Go home',
    where: 'Every route error boundary (app, auth, marketing, global)',
  },
  // Navigation unit: an address with no page.
  'route.not-found': {
    status: 'error',
    surface: 'page',
    statusLabel: 'Not found',
    title: 'This page doesn’t exist',
    primary: 'Go home',
    where: 'Any address with no page (app/not-found.tsx)',
  },
  'watchlist.empty': {
    status: 'empty',
    surface: 'page',
    section: 'Watchlist',
    statusLabel: 'Empty',
    title: 'No companies saved yet',
    description: 'Press the star on any company page to save it.',
    primary: 'Find a company',
    where: '/dashboard/watchlist, signed in with nothing saved',
  },
  'signals.unpublished': {
    status: 'empty',
    surface: 'page',
    section: 'Signals',
    statusLabel: 'Being built',
    title: 'Signals aren’t published yet',
    primary: 'Open weekly ranking',
    fallback: 'Find a company',
    where: '/screener',
  },
  'markets.unpublished': {
    status: 'empty',
    surface: 'page',
    section: 'Markets',
    statusLabel: 'Being built',
    title: 'Market direction isn’t published yet',
    primary: 'Open weekly ranking',
    fallback: 'Find a company',
    secondary: 'Open calendar',
    where: '/markets',
  },
  'atlas.unpublished': {
    status: 'empty',
    surface: 'page',
    section: 'Correlation',
    statusLabel: 'Being built',
    title: 'The weekly atlas isn’t published yet',
    primary: 'Open weekly ranking',
    fallback: 'Find a company',
    where: '/markets/network, before the first weekly atlas exists (404)',
  },
  'atlas.failed': {
    status: 'error',
    surface: 'page',
    section: 'Correlation',
    statusLabel: 'Error',
    title: 'The atlas didn’t load',
    primary: 'Try again',
    where: '/markets/network, when the weekly atlas cannot be read',
  },
  'alerts.failed': {
    status: 'error',
    surface: 'page',
    section: 'Alerts',
    statusLabel: 'Error',
    title: 'Alerts didn’t load',
    primary: 'Try again',
    where: '/alerts, when the inbox cannot be read',
  },
  'companies.failed': {
    status: 'error',
    surface: 'inline',
    statusLabel: 'Error',
    title: 'Companies didn’t load',
    primary: 'Try again',
    where: '/companies, when the figures cannot be read',
  },
  'companies.failed.wait': {
    status: 'error',
    surface: 'inline',
    statusLabel: 'Error',
    title: 'Companies didn’t load',
    description: 'You can try again {wait}.',
    primary: 'Try again',
    where: '/companies, when the figures cannot be read and the answer says when to ask again',
  },
  'alerts.unpublished': {
    status: 'empty',
    surface: 'inline',
    statusLabel: 'Being built',
    title: 'Alerts aren’t open yet',
    primary: 'Open theses',
    where: '/alerts: the timeline column, when the inbox is not served (404); tested theses show beside it as quiet sources',
  },
  'alerts.new': {
    status: 'empty',
    surface: 'page',
    section: 'Alerts',
    statusLabel: 'Empty',
    title: 'No alerts yet',
    description: 'Watch a tested thesis to hear when its evidence moves.',
    primary: 'Test a thesis',
    where: '/alerts, on an account with no theses',
  },

  // Inline: one block failed or is gated; the rest of the page works.
  'atlas-place.signed-out': {
    status: 'invite',
    surface: 'inline',
    statusLabel: 'Free account',
    title: 'See {ticker} on the map',
    description: 'Its real place and links appear after you sign in.',
    primary: 'Sign in',
    secondary: 'Create account',
    where: 'Company page: the map block, signed out',
  },

  'atlas.panel.failed': {
    status: 'error',
    surface: 'inline',
    statusLabel: 'Error',
    title: 'Details didn’t load',
    primary: 'Try again',
    where: 'Atlas details panel: a region or company read that fails',
  },
  'atlas.panel.signed-out': {
    status: 'invite',
    surface: 'inline',
    statusLabel: 'Free account',
    title: 'See every company here',
    primary: 'Create account',
    secondary: 'Sign in',
    where: 'Atlas details panel: a read the backend refuses without an account',
  },
  'atlas.company.signed-out': {
    status: 'invite',
    surface: 'inline',
    statusLabel: 'Free account',
    title: 'See where {ticker} sits',
    description: 'Its place on the map and all {count} ties.',
    primary: 'Create account',
    secondary: 'Sign in',
    note: 'No card, no trial.',
    where: 'Atlas details panel: a company signed out, under its five strongest ties and the locked rest',
  },
  'atlas.density.signed-out': {
    status: 'invite',
    surface: 'inline',
    statusLabel: 'Free account',
    title: 'See every company here',
    primary: 'Create account',
    secondary: 'Sign in',
    where: 'Atlas map, signed out: zoomed in with density patches in view, until hidden or zoomed out',
  },
  'atlas.limit.signed-out': {
    status: 'invite',
    surface: 'inline',
    statusLabel: 'Free account',
    title: 'Keep exploring with an account',
    description: 'More companies open {wait} without an account.',
    primary: 'Create account',
    secondary: 'Sign in',
    note: 'No card, no trial.',
    where: 'Atlas details panel: a company read over the browsing limit, signed out (429)',
  },
  'atlas.limit.plan': {
    status: 'locked',
    surface: 'inline',
    statusLabel: 'Plan limit',
    title: 'Company limit reached',
    description: 'More companies open {wait}.',
    primary: 'See plans',
    where: 'Atlas details panel: a company read over the plan’s limit, signed in (429)',
  },
  'atlas.panel.pro': {
    status: 'locked',
    surface: 'inline',
    statusLabel: 'Pro feature',
    title: 'Earlier weeks with Pro',
    primary: 'See plans',
    where: 'Atlas details panel: a read of an earlier week, refused without Pro',
  },
  'atlas.groups.empty': {
    status: 'empty',
    surface: 'inline',
    statusLabel: 'Empty',
    title: 'No groups yet',
    description: 'Select companies on the map, then save them as a group.',
    primary: 'Select companies',
    where: 'Atlas Groups sheet (Pro), before any group is saved',
  },

  // Overlay: a block a plan unlocks, over a blurred, made-up picture of itself.
  'picks.pro-only': {
    status: 'locked',
    surface: 'overlay',
    statusLabel: 'Pro feature',
    title: '{list} ranking, in full',
    primary: 'See plans',
    offer: { label: 'Free this week', title: 'Top {count} in {sector}' },
    where: 'Picks: a ranking without Pro, signed in, in the list’s place beside its dots',
  },
  'picks.pro-only.signed-out': {
    status: 'locked',
    surface: 'overlay',
    statusLabel: 'Pro feature',
    title: '{list} ranking, in full',
    primary: 'See plans',
    secondary: 'Sign in',
    offer: { label: 'Free this week', title: 'Top {count} in {sector}' },
    where: 'Picks: a ranking without Pro, signed out, in the list’s place beside its dots',
  },
  'country.companies.more': {
    status: 'locked',
    surface: 'inline',
    statusLabel: 'Pro feature',
    title: '{count} more companies',
    description: 'The whole list opens with Pro.',
    primary: 'See plans',
    where: 'Country page, Companies: under the first 20 rows, without a paid plan',
  },

  // Fundamentals in Quarters (quarterly-view-spec.md, section 3). The years come from the one
  // plan-window definition (HISTORY_YEARS), never a copy of it.: the window moved past the
  // reader's plan, over made-up bars blurred in the chart (no value, date or count of theirs).
  // `inline`, not `overlay`: the overlay's header is taller than the chart.
  'statements.quarters.locked.signed-out': {
    status: 'locked',
    surface: 'inline',
    statusLabel: 'Free account',
    title: 'Earlier quarters, free',
    description: `Sign up to open ${FREE_YEARS_WORD} years of quarters.`,
    short: `Free account: ${HISTORY_YEARS.free} years`,
    primary: 'Create account',
    secondary: 'Sign in',
    where: 'Company Fundamentals, Quarters: the window dragged before the signed-out history',
  },
  'statements.quarters.locked.free': {
    status: 'locked',
    surface: 'inline',
    statusLabel: 'Pro feature',
    title: 'Every quarter on record',
    description: `Free accounts see ${FREE_YEARS_WORD} years.`,
    short: 'Pro: every quarter',
    primary: 'See plans',
    where: 'Company Fundamentals, Quarters: the window dragged before a free account’s history',
  },

  // Inline, continued.
  'research.failed': {
    status: 'error',
    surface: 'inline',
    statusLabel: 'Error',
    title: '{ticker} research didn’t load',
    primary: 'Try again',
    where: 'Company page: a research tab whose data failed',
  },
  'account.plan.failed': {
    status: 'error',
    surface: 'inline',
    statusLabel: 'Error',
    title: 'Your plan didn’t load',
    primary: 'Try again',
    where: '/account/plan: the plan block, when the account read fails',
  },

  'company.failed': {
    status: 'error',
    surface: 'inline',
    statusLabel: 'Error',
    title: '{ticker} didn’t load',
    primary: 'Try again',
    where: 'Company page: the overview or the listing status failed, under the company header',
  },
  'company.limit.signed-out': {
    status: 'invite',
    surface: 'inline',
    statusLabel: 'Free account',
    title: 'Keep reading with an account',
    description: 'More company pages open {wait} without an account.',
    primary: 'Create account',
    secondary: 'Sign in',
    note: 'No card, no trial.',
    where: 'Company page: the browsing limit, reached signed out',
  },
  'company.limit.plan': {
    status: 'locked',
    surface: 'inline',
    statusLabel: 'Plan limit',
    title: 'Company page limit reached',
    description: 'More pages open {wait}.',
    primary: 'See plans',
    where: 'Company page: the plan’s limit, reached signed in',
  },
  'instrument.limit.signed-out': {
    status: 'invite',
    surface: 'inline',
    statusLabel: 'Free account',
    title: 'Keep reading with an account',
    description: 'More pages like this open {wait} without an account.',
    primary: 'Create account',
    secondary: 'Sign in',
    note: 'No card, no trial.',
    where: 'Indicator page: the browsing limit, reached signed out (429)',
  },
  'instrument.limit.plan': {
    status: 'locked',
    surface: 'inline',
    statusLabel: 'Plan limit',
    title: 'Page limit reached',
    description: 'More pages like this open {wait}.',
    primary: 'See plans',
    where: 'Indicator page: the plan’s limit, reached signed in (429)',
  },
  'instrument.day.unkept': {
    status: 'empty',
    surface: 'inline',
    statusLabel: 'Empty',
    title: 'No figures kept from {day}',
    primary: 'See today',
    where: 'Indicator page: read on a past day the backend has nothing of',
  },
  'instrument.auctions.failed': {
    status: 'warning',
    surface: 'inline',
    statusLabel: 'Some missing',
    title: 'Auctions didn’t load',
    description: 'Reload the page to see them.',
    primary: 'Reload page',
    where: 'Government bond page: under the events of a month, which then has all but them',
  },
  'instrument.past.failed': {
    status: 'warning',
    surface: 'inline',
    statusLabel: 'Some missing',
    title: 'Past dates didn’t load',
    description: 'Reload the page to see them.',
    primary: 'Reload page',
    where: 'Government bond page: under the yield curve, which then has its last close alone',
  },
  'currency.basket.none': {
    status: 'empty',
    surface: 'inline',
    statusLabel: 'Empty',
    title: 'No trade basket for {name}',
    description: 'Its rate shows in any other currency.',
    primary: 'See in dollars',
    where: 'Currency page: read in the currency itself, when it has no trade basket',
  },
  'currency.rate.none': {
    status: 'empty',
    surface: 'inline',
    statusLabel: 'Empty',
    title: 'No rate in {name}',
    description: 'The source has no rate in this currency.',
    primary: 'See in dollars',
    where: 'Currency and coin pages: read in a currency whose rate we may not show',
  },
  'currency.related.tied': {
    status: 'empty',
    surface: 'inline',
    statusLabel: 'Empty',
    title: 'Nothing to compare in {name}',
    description: 'It moves less than 0.1% in a typical week.',
    primary: 'See trade basket',
    where: 'Currency page: related currencies of one tied to the reader’s currency',
  },
  'country.market.rate': {
    status: 'empty',
    surface: 'inline',
    statusLabel: 'Empty',
    title: 'No rate in {name}',
    description: 'The source has no rate between this currency and that of the market.',
    primary: 'See own currency',
    where: 'Country page: its stock market, read in a currency without an exchange rate',
  },
  'country.figures.none': {
    status: 'empty',
    surface: 'inline',
    statusLabel: 'Empty',
    title: 'No figures for {name}',
    description: 'None of the sources publishes its economy.',
    primary: 'See all countries',
    where: 'Country page: the first chapter of a country that no source has a figure of',
  },
  'country.figure.none': {
    status: 'empty',
    surface: 'inline',
    statusLabel: 'Empty',
    title: 'No figure for {name}',
    description: 'None of the sources has it for this country.',
    primary: 'See its output',
    where: 'Country page: the first chapter, on a figure that this country does not have',
  },
  'company.prices.failed': {
    status: 'error',
    surface: 'inline',
    statusLabel: 'Error',
    title: '{ticker} prices didn’t load',
    primary: 'Try again',
    where: 'Company page: the price chart, or the technicals, when their prices failed',
  },
  'company.prices.empty': {
    status: 'empty',
    surface: 'inline',
    statusLabel: 'Empty',
    title: 'No prices for {ticker}',
    primary: 'Open fundamentals',
    where: 'Company page: the price chart, when the company or the fund has no price history',
  },
  'company.figures.none': {
    status: 'empty',
    surface: 'inline',
    statusLabel: 'Empty',
    title: 'No figures for {ticker}',
    primary: 'Open fundamentals',
    where: 'Company page: the figures under the price chart, for a company that is not among those that have them',
  },
  'company.figures.failed': {
    status: 'error',
    surface: 'inline',
    statusLabel: 'Error',
    title: '{ticker} figures didn’t load',
    primary: 'Try again',
    where: 'Company page: the figures under the price chart, when they cannot be read',
  },
  'company.figures.failed.wait': {
    status: 'error',
    surface: 'inline',
    statusLabel: 'Error',
    title: '{ticker} figures didn’t load',
    description: 'You can try again {wait}.',
    primary: 'Try again',
    where: 'Company page: the figures under the price chart, when the answer says when to ask again',
  },
  'calendar.failed': {
    status: 'error',
    surface: 'inline',
    statusLabel: 'Error',
    title: 'The calendar didn’t load',
    primary: 'Try again',
    where: '/calendar: the week or the month, when its events fail to load',
  },
  'calendar.limit.signed-out': {
    status: 'invite',
    surface: 'inline',
    statusLabel: 'Free account',
    title: 'Keep browsing with an account',
    description: 'More weeks open {wait} without an account.',
    primary: 'Create account',
    secondary: 'Sign in',
    note: 'No card, no trial.',
    where: '/calendar: the browsing limit, reached signed out (429)',
  },
  'calendar.limit.plan': {
    status: 'locked',
    surface: 'inline',
    statusLabel: 'Plan limit',
    title: 'Calendar limit reached',
    description: 'More weeks open {wait}.',
    primary: 'See plans',
    where: '/calendar: the plan’s limit, reached signed in (429)',
  },
  'calendar.no-match': {
    status: 'empty',
    surface: 'inline',
    statusLabel: 'Empty',
    title: 'No company matches this week',
    primary: 'Show all',
    where: '/calendar, week: a search or a sector that finds no company',
  },
  'calendar.no-event': {
    status: 'empty',
    surface: 'inline',
    statusLabel: 'Empty',
    title: 'Nothing matches these filters',
    primary: 'Show all',
    where: '/calendar: a type together with other filters in the week, or any filters in the month, that leave nothing',
  },
  'calendar.watchlist.none': {
    status: 'empty',
    surface: 'inline',
    statusLabel: 'Empty',
    title: 'None of your companies this week',
    primary: 'Show all',
    where: '/calendar, week: the watchlist filter, when no watched company has a date',
  },
  'picks.failed': {
    status: 'error',
    surface: 'inline',
    statusLabel: 'Error',
    title: '{list} ranking didn’t load',
    primary: 'Try again',
    where: 'Picks: the ranking list, when the snapshot fails',
  },
  'picks.empty': {
    status: 'empty',
    surface: 'inline',
    statusLabel: 'Empty',
    title: 'No companies qualified',
    primary: 'Open weekly ranking',
    fallback: 'Find a company',
    where: 'Picks: a ranking where no company qualified',
  },
  'picks.weekly.empty': {
    status: 'empty',
    surface: 'inline',
    statusLabel: 'Empty',
    title: 'No companies qualified',
    primary: 'Find a company',
    where: '/picks/weekly, a week whose sector has no company that qualifies',
  },
  'chart.events.failed': {
    status: 'error',
    surface: 'inline',
    statusLabel: 'Error',
    title: 'Events didn’t load',
    primary: 'Try again',
    secondary: 'Dismiss',
    where: 'Expanded chart: Events pressed after the events failed',
  },

  // The personal area: the watchlist and saved research.
  'watchlist.failed': {
    status: 'error',
    surface: 'page',
    section: 'Watchlist',
    statusLabel: 'Error',
    title: 'Your watchlist didn’t load',
    description: 'Your saved companies are safe.',
    primary: 'Try again',
    where: '/dashboard/watchlist, when the list itself fails',
  },
  'watchlist.figures-failed': {
    status: 'error',
    surface: 'inline',
    statusLabel: 'Error',
    title: 'Figures didn’t load',
    primary: 'Try again',
    where: '/dashboard/watchlist, over the list, when the figures cannot be read',
  },
  'watchlist.figures-failed.wait': {
    status: 'error',
    surface: 'inline',
    statusLabel: 'Error',
    title: 'Figures didn’t load',
    description: 'You can try again {wait}.',
    primary: 'Try again',
    where: '/dashboard/watchlist, over the list, when the figures cannot be read and the answer says when to ask again',
  },
  'watchlist.scores-failed': {
    status: 'error',
    surface: 'inline',
    statusLabel: 'Error',
    title: 'Some scores didn’t load',
    primary: 'Try again',
    where: '/dashboard/watchlist, under the list, when some companies’ scores fail',
  },
  'research.saved.signed-out': {
    status: 'invite',
    surface: 'page',
    section: 'Saved research',
    statusLabel: 'Free account',
    title: 'Sign in to see saved research',
    description: 'Your questions and answers, private to you.',
    primary: 'Sign in',
    secondary: 'Create account',
    note: 'No card, no trial.',
    where: '/dashboard/research, signed out',
  },
  'research.saved.empty': {
    status: 'empty',
    surface: 'page',
    section: 'Saved research',
    statusLabel: 'Empty',
    title: 'No saved research yet',
    description: 'Ask a question on any company’s AI Research tab.',
    primary: 'Find a company',
    where: '/dashboard/research, signed in with no saved question',
  },
  'research.saved.failed': {
    status: 'error',
    surface: 'page',
    section: 'Saved research',
    statusLabel: 'Error',
    title: 'Saved research didn’t load',
    description: 'Your questions and answers are safe.',
    primary: 'Try again',
    where: '/dashboard/research, when the list fails',
  },
  'research.answer.failed': {
    status: 'error',
    surface: 'page',
    section: 'Saved research',
    statusLabel: 'Error',
    title: 'This answer didn’t load',
    primary: 'Try again',
    secondary: 'Open saved research',
    where: '/dashboard/research/[id], when the saved answer fails to load',
  },
  'research.answer.unfinished': {
    status: 'error',
    surface: 'inline',
    statusLabel: 'Error',
    title: 'This answer didn’t finish',
    primary: 'Ask again',
    where: '/dashboard/research/[id]: the answer block of a run that failed',
  },
  'research.answer.writing': {
    status: 'empty',
    surface: 'inline',
    statusLabel: 'Empty',
    title: 'Answer still being written',
    primary: 'Check again',
    where: '/dashboard/research/[id]: the answer block of a run still writing',
  },
  'research.answer.none': {
    status: 'empty',
    surface: 'inline',
    statusLabel: 'Empty',
    title: 'No answer saved',
    primary: 'Ask again',
    where: '/dashboard/research/[id]: the answer block of a finished run with no text',
  },
  'alerts.empty': {
    status: 'empty',
    surface: 'inline',
    statusLabel: 'Empty',
    title: 'No alerts yet',
    description: 'They arrive when a thesis or panel you watch changes.',
    primary: 'Open theses',
    where: '/alerts: the timeline, when the inbox is empty',
  },
  'alerts.filtered': {
    status: 'empty',
    surface: 'inline',
    statusLabel: 'Empty',
    title: 'No alerts match',
    primary: 'Clear filters',
    where: '/alerts: the timeline, when the filters leave nothing',
  },

  // ---------- Model Lab · home unit (lab.*) ----------
  // Owned by the Model Lab home unit (foundation, 2026-12-01). Other Model Lab
  // units keep their words in their own blocks: lab.thesis.*, lab.results.*,
  // lab.run.*, lab.composer.*.

  // The Lab frame, when the Model Lab is not served at all.
  'lab.unpublished': {
    status: 'empty',
    surface: 'page',
    section: 'Model Lab',
    statusLabel: 'Being built',
    title: 'Model Lab isn’t open yet',
    primary: 'Open watchlist',
    where: '/lab/** (the Lab frame), when the Model Lab is not served: the viewer answers 404',
  },
  // Lab places not built yet (FO-2 frame). "Not yet" is the Lab's own availability word
  // (N-decisions §9), used as a status label only for a Lab place with `.unpublished`.
  'lab.runs.unpublished': {
    status: 'empty',
    surface: 'page',
    section: 'Model Lab',
    statusLabel: 'Not yet',
    title: 'Runs list isn’t open',
    description: 'Each thesis lists its own runs.',
    primary: 'Open Lab home',
    where: '/lab/runs, while the platform answers 404 for the run index (before finance-backend#199 is installed)',
  },
  // FO-5: the Runs index, one job at a time.
  'lab.runs.none': {
    status: 'empty',
    surface: 'inline',
    statusLabel: 'Empty',
    title: 'No runs yet',
    description: 'A run tests one thesis on past prices.',
    primary: 'New thesis',
    where: '/lab/runs: no job has a run on this account',
  },
  'lab.runs.job-empty': {
    status: 'empty',
    surface: 'inline',
    statusLabel: 'Empty',
    title: 'Job has no runs',
    primary: 'Open Lab home',
    where: '/lab/runs?job=…: the job asked for has no run, while others have some',
  },
  'lab.runs.filtered': {
    status: 'empty',
    surface: 'inline',
    statusLabel: 'Empty',
    title: 'No runs match',
    primary: 'Clear filters',
    where: '/lab/runs: the search, kept or stocks filter leaves nothing on this job; /lab/compare: the picker search leaves no run',
  },
  'lab.features.unpublished': {
    status: 'empty',
    surface: 'page',
    section: 'Feature Lab',
    statusLabel: 'Not yet',
    title: 'Features, their links and sets',
    description: 'A new thesis lists the features it can use.',
    primary: 'New thesis',
    where: '/lab/features, until the Feature Lab is built (FO-8)',
  },
  // ---- Feature Lab v1 (FO-8): begin ----
  'lab.features.family.empty': {
    status: 'empty',
    surface: 'inline',
    statusLabel: 'Empty',
    title: 'Family has no features',
    primary: 'Show all families',
    where: '/lab/features?family=<id>: a family the catalogue lists with no features yet (Quality, Value, Growth today)',
  },
  'lab.features.sets.unpublished': {
    status: 'empty',
    surface: 'inline',
    section: 'Feature Lab',
    statusLabel: 'Not yet',
    title: 'No sets to show',
    description: 'A run takes whole families; none is open yet.',
    primary: 'Open catalogue',
    where: '/lab/features/sets: no family with features is available, so there is no set to show',
  },
  'lab.features.map.locked': {
    status: 'locked',
    surface: 'inline',
    statusLabel: 'Locked',
    title: 'Feature groups stay internal',
    description: 'They open on the internal plan only.',
    short: 'Internal plan only',
    primary: 'Open theses',
    where: '/lab/features: the label-free map is refused below the internal plan (403)',
  },
  'lab.features.map.failed': {
    status: 'error',
    surface: 'inline',
    statusLabel: 'Error',
    title: 'Groups did not load',
    primary: 'Try again',
    where: '/lab/features: the label-free map read failed (timeout, upstream, malformed)',
  },
  'lab.features.links.locked': {
    status: 'locked',
    surface: 'inline',
    statusLabel: 'Locked',
    title: 'Links stay internal',
    description: 'They open on the internal plan only.',
    short: 'Internal plan only',
    primary: 'Open theses',
    where: '/lab/features: the evidence for the chosen target is refused below the internal plan (403); the groups still show',
  },
  'lab.features.links.failed': {
    status: 'error',
    surface: 'inline',
    statusLabel: 'Error',
    title: 'Links did not load',
    primary: 'Try again',
    where: '/lab/features: the evidence read for the chosen target failed; the groups still show',
  },
  'lab.features.thin': {
    status: 'warning',
    surface: 'inline',
    statusLabel: 'Warning',
    title: 'Thin sample',
    description: '{name}.',
    short: 'Thin sample',
    primary: 'Show all',
    where: '/lab/features: the trust line names a shortfall (too few stocks per date, too little history)',
  },
  'lab.features.filtered': {
    status: 'empty',
    surface: 'inline',
    statusLabel: 'Empty',
    title: 'No groups match',
    primary: 'Clear filters',
    where: '/lab/features: the search or a filter leaves no feature in the catalogue',
  },
  'lab.features.used-by.empty': {
    status: 'empty',
    surface: 'inline',
    statusLabel: 'Empty',
    title: 'No kept model uses it',
    primary: 'Open models',
    where: '/lab/features/<id>: "Used by" is served and none of the viewer\'s kept models reported this feature',
  },
  // ---- Feature Lab v1 (FO-8): end ----

  // Compare (FO-6): the page needs two runs of one job and never lists every run to pick from.
  'lab.compare.pick': {
    status: 'empty',
    surface: 'page',
    section: 'Compare',
    statusLabel: 'Empty',
    title: 'Pick two runs',
    description: 'Compare two runs of the same job, from a run or its thesis.',
    primary: 'Open Lab home',
    where: '/lab/compare with no runs parameter, or one that does not read',
  },
  'lab.compare.no-job': {
    status: 'empty',
    surface: 'page',
    section: 'Compare',
    statusLabel: 'Empty',
    title: 'No job recorded',
    description: 'A run with no recorded job cannot be paired.',
    primary: 'Open run',
    where: '/lab/compare with one run whose job is not recorded',
  },

  // Every failed Model Lab read, by error code (components/model-lab/Problem.tsx).
  // Page: the route has nothing to show. Inline (.inline): one block failed.
  'lab.error.unauthenticated': {
    status: 'invite',
    surface: 'page',
    section: 'Model Lab',
    statusLabel: 'Free account',
    title: 'Sign in to use Model Lab',
    description: 'Test your own ideas on past prices, costs included.',
    primary: 'Sign in',
    secondary: 'Create account',
    note: 'No card, no trial.',
    where: '/lab/**, signed out (401)',
  },
  'lab.error.forbidden': {
    status: 'error',
    surface: 'page',
    section: 'Model Lab',
    statusLabel: 'No access',
    title: 'Not open to your account',
    primary: 'Open theses',
    where: '/lab/**: a page the account may not open (403)',
  },
  'lab.error.not-found': {
    status: 'error',
    surface: 'page',
    section: 'Model Lab',
    statusLabel: 'Not found',
    title: 'Not in your Model Lab',
    primary: 'Open theses',
    where: '/lab/**: a thesis, test, run or panel that does not exist or is not the reader’s (404)',
  },
  'lab.error.conflict': {
    status: 'error',
    surface: 'page',
    section: 'Model Lab',
    statusLabel: 'Error',
    title: 'This changed since you opened it',
    primary: 'Try again',
    where: '/lab/**: the page changed while it was read (409)',
  },
  'lab.error.invalid': {
    status: 'error',
    surface: 'page',
    section: 'Model Lab',
    statusLabel: 'Error',
    title: 'This link isn’t valid',
    primary: 'Open theses',
    where: '/lab/**: the address asks for something that cannot be read (400, 422)',
  },
  'lab.error.quota': {
    status: 'error',
    surface: 'page',
    section: 'Model Lab',
    statusLabel: 'Limit reached',
    title: 'Test allowance used up',
    primary: 'See plans',
    where: '/lab/**: a page read refused for the allowance (402)',
  },
  'lab.error.rate-limited': {
    status: 'error',
    surface: 'page',
    section: 'Model Lab',
    statusLabel: 'Error',
    title: 'Too many requests at once',
    description: 'Try again {wait}.',
    primary: 'Try again',
    where: '/lab/**: too many reads in a short time (429, with its wait)',
  },
  'lab.error.unavailable': {
    status: 'error',
    surface: 'page',
    section: 'Model Lab',
    statusLabel: 'Error',
    title: 'Model Lab didn’t respond',
    description: 'Try again {wait}.',
    primary: 'Try again',
    where: '/lab/**, /alerts: the account’s access could not be read, or a page read that answered 503',
  },
  'lab.error.failed-verification': {
    status: 'error',
    surface: 'page',
    section: 'Model Lab',
    statusLabel: 'Error',
    title: 'These results failed verification',
    description: 'Trying again won’t change them.',
    primary: 'Open theses',
    where: '/lab/runs/[id]: stored results that failed verification (500 on this route only)',
  },
  'lab.error.upstream': {
    status: 'error',
    surface: 'page',
    section: 'Model Lab',
    statusLabel: 'Error',
    title: 'This page didn’t load',
    primary: 'Try again',
    where: '/lab/**: any other failed read',
  },
  'lab.error.unauthenticated.inline': {
    status: 'invite',
    surface: 'inline',
    statusLabel: 'Free account',
    title: 'Sign in to see this',
    primary: 'Sign in',
    secondary: 'Create account',
    note: 'No card, no trial.',
    where: '/lab/**: one block, signed out (401)',
  },
  'lab.error.forbidden.inline': {
    status: 'error',
    surface: 'inline',
    statusLabel: 'No access',
    title: 'Not open to your account',
    primary: 'Open theses',
    where: '/lab/**: one block the account may not open (403)',
  },
  'lab.error.not-found.inline': {
    status: 'error',
    surface: 'inline',
    statusLabel: 'Not found',
    title: 'Not in your Model Lab',
    primary: 'Open theses',
    where: '/lab/**: one block whose source does not exist or is not the reader’s (404)',
  },
  'lab.error.conflict.inline': {
    status: 'error',
    surface: 'inline',
    statusLabel: 'Error',
    title: 'This changed since you opened it',
    primary: 'Try again',
    where: '/lab/**: one block that changed while it was read (409)',
  },
  'lab.error.invalid.inline': {
    status: 'error',
    surface: 'inline',
    statusLabel: 'Error',
    title: 'This section can’t be shown',
    primary: 'Open theses',
    where: '/lab/**: one block asked for something that cannot be read (400, 422)',
  },
  'lab.error.quota.inline': {
    status: 'error',
    surface: 'inline',
    statusLabel: 'Limit reached',
    title: 'Test allowance used up',
    primary: 'See plans',
    where: '/lab/**: one block refused for the allowance (402)',
  },
  'lab.error.rate-limited.inline': {
    status: 'error',
    surface: 'inline',
    statusLabel: 'Error',
    title: 'Too many requests at once',
    description: 'Try again {wait}.',
    primary: 'Try again',
    where: '/lab/**: one block, too many reads in a short time (429)',
  },
  'lab.error.unavailable.inline': {
    status: 'error',
    surface: 'inline',
    statusLabel: 'Error',
    title: 'This section didn’t respond',
    description: 'Try again {wait}.',
    primary: 'Try again',
    where: '/lab/**: one block whose read answered 503',
  },
  'lab.error.failed-verification.inline': {
    status: 'error',
    surface: 'inline',
    statusLabel: 'Error',
    title: 'These results failed verification',
    description: 'Trying again won’t change them.',
    primary: 'Open theses',
    where: '/lab/**: one block of stored results that failed verification',
  },
  'lab.error.upstream.inline': {
    status: 'error',
    surface: 'inline',
    statusLabel: 'Error',
    title: 'This section didn’t load',
    primary: 'Try again',
    where: '/lab/**: one block, any other failed read',
  },
  // The home unit's screens: /lab/review.
  'lab.admin.shared.empty': {
    status: 'empty',
    surface: 'inline',
    statusLabel: 'Empty',
    title: 'Nothing shared yet',
    description: 'Share one of your theses from its page.',
    primary: 'Open theses',
    where: '/lab/review, Shared theses: no admin has shared a thesis',
  },
  'lab.admin.candidates.empty': {
    status: 'empty',
    surface: 'inline',
    statusLabel: 'Empty',
    title: 'No candidates yet',
    description: 'Owners propose their models from the model card.',
    primary: 'See shared theses',
    where: '/lab/review, Candidates: no owner has a proposal standing',
  },
  'lab.admin.shared.unpublished': {
    status: 'empty',
    surface: 'inline',
    statusLabel: 'Being built',
    title: 'Shared list not built yet',
    primary: 'Open theses',
    where: '/lab/review, Shared theses: the platform does not serve the list (404)',
  },
  'lab.admin.candidates.unpublished': {
    status: 'empty',
    surface: 'inline',
    statusLabel: 'Being built',
    title: 'Candidates not built yet',
    primary: 'Open theses',
    where: '/lab/review, Candidates: the platform does not serve the list (404)',
  },
  'lab.admin.candidates.empty.no-shared': {
    status: 'empty',
    surface: 'inline',
    statusLabel: 'Empty',
    title: 'No candidates yet',
    primary: 'Open theses',
    where: '/lab/review, Candidates: none proposed, and the shared list is not served either',
  },
  // ---- Phase 5, models and proposals (F5.1): begin ----
  'lab.models.empty': {
    status: 'empty',
    surface: 'inline',
    statusLabel: 'Empty',
    title: 'No models yet',
    description: 'Keep a variant on a run and it becomes a model.',
    primary: 'New thesis',
    where: '/lab/models: the viewer has kept no variant',
  },
  'lab.models.locked': {
    status: 'locked',
    surface: 'inline',
    statusLabel: 'Locked',
    title: 'Models stay internal',
    description: 'Kept models open on the internal plan only.',
    primary: 'Open theses',
    where: '/lab/models, /lab/models/ratings, /lab/models/panel: models are refused below the internal plan (403)',
  },
  'lab.model.propose-confirm': {
    status: 'warning',
    surface: 'dialog',
    statusLabel: 'Consent',
    title: 'Propose to Vesconte',
    description: 'Read the text, then agree to send it.',
    primary: 'Propose',
    secondary: 'Not now',
    where: '/lab/models/[id], right after Propose to Vesconte is pressed: the served consent text and its checkbox',
  },
  'lab.model.propose-refused': {
    status: 'warning',
    surface: 'inline',
    statusLabel: 'Warning',
    title: 'Not proposed',
    description: '{name}',
    primary: 'Open the run',
    where: '/lab/models/[id], after a proposal is refused with a closed reason about the hold-out or the record',
  },
  'lab.model.consent-changed': {
    status: 'warning',
    surface: 'inline',
    statusLabel: 'Warning',
    title: 'The consent text changed',
    description: 'Read the new text before you propose.',
    primary: 'Read it again',
    where: '/lab/models/[id], after a proposal is refused with consent_text_outdated',
  },
  'lab.model.consent-failed': {
    status: 'error',
    surface: 'dialog',
    statusLabel: 'Error',
    title: 'The consent text didn’t load',
    primary: 'Try again',
    where: '/lab/models/[id], right after Propose to Vesconte, when the consent text read fails',
  },
  'lab.model.propose-failed': {
    status: 'error',
    surface: 'dialog',
    statusLabel: 'Error',
    title: 'The proposal didn’t go through',
    primary: 'Try again',
    where: '/lab/models/[id], right after Propose fails to reach the platform',
  },
  'lab.model.withdraw-confirm': {
    status: 'warning',
    surface: 'dialog',
    statusLabel: 'Final',
    title: 'Withdraw the proposal',
    description: 'This model can’t be proposed again.',
    primary: 'Withdraw',
    secondary: 'Keep it',
    where: '/lab/models/[id], right after Withdraw is pressed on a standing proposal',
  },
  'lab.model.withdraw-refused': {
    status: 'warning',
    surface: 'inline',
    statusLabel: 'Warning',
    title: 'Not withdrawn',
    description: '{name}',
    primary: 'Open the run',
    where: '/lab/models/[id], after a withdrawal is refused with a closed reason (the reader’s role)',
  },
  'lab.model.withdraw-failed': {
    status: 'error',
    surface: 'dialog',
    statusLabel: 'Error',
    title: 'The withdrawal didn’t go through',
    primary: 'Try again',
    where: '/lab/models/[id], right after Withdraw fails to reach the platform',
  },
  // ---- Phase 5, models and proposals (F5.1): end ----
  // ---------- end of lab.* (home unit) ----------

  // ---- Model Lab thesis and results unit (lab.thesis.*, lab.results.*, lab.run.*): begin ----
  'lab.thesis.tests-empty': {
    status: 'empty',
    surface: 'inline',
    statusLabel: 'Empty',
    title: 'No runs on this thesis',
    primary: 'Test thesis',
    where: '/lab/theses/[id], Runs block: a thesis with no run yet',
  },
  'lab.thesis.untested': {
    status: 'empty',
    surface: 'inline',
    statusLabel: 'Empty',
    title: 'No finished run yet',
    description: 'A run that is still going shows here once it ends.',
    primary: 'Test thesis',
    where: '/lab/theses/[id], Latest run block: evidence status untested',
  },
  'lab.thesis.evidence-expired': {
    status: 'empty',
    surface: 'inline',
    statusLabel: 'Empty',
    title: 'These results were removed',
    description: 'Test again to get new numbers on the same settings.',
    primary: 'Test again',
    secondary: 'Open run',
    where: '/lab/theses/[id], Latest run block: evidence status expired',
  },
  'lab.thesis.share-failed': {
    status: 'error',
    surface: 'dialog',
    statusLabel: 'Error',
    title: 'Thesis wasn’t shared',
    primary: 'Try again',
    where: '/lab/theses/[id] header (admins), right after Share fails',
  },
  'lab.results.expired': {
    status: 'empty',
    surface: 'inline',
    statusLabel: 'Empty',
    title: 'These results were removed',
    description: 'Test again to get new numbers on the same settings.',
    primary: 'Test again',
    secondary: 'Open thesis',
    where: '/lab/runs/[id], a run whose results retention removed; its settings stay beside it',
  },
  'lab.results.not-completed': {
    status: 'empty',
    surface: 'page',
    statusLabel: 'Empty',
    title: 'No results for this run',
    description: 'It may still be running, or it stopped early.',
    primary: 'All theses',
    where: '/lab/runs/[id], when the run has not completed (409)',
  },
  // A failed guard, in the block whose evidence answers it (model-lab-checks §3).
  'lab.run.guard-fails': {
    status: 'warning',
    surface: 'inline',
    statusLabel: 'Warning',
    title: 'A guard does not hold',
    description: '{name}.',
    primary: 'See the guard',
    where: '/lab/runs/[id], any block: one of its guards does not hold',
  },
  'lab.run.keep-refused': {
    status: 'warning',
    surface: 'inline',
    statusLabel: 'Warning',
    title: 'Not kept',
    description: '{name}',
    primary: 'See the guards',
    where: '/lab/runs/[id] header, after Keep this variant is refused with a closed reason',
  },
  'lab.run.keep-failed': {
    status: 'error',
    surface: 'dialog',
    statusLabel: 'Error',
    title: 'The keep didn’t go through',
    primary: 'Try again',
    where: '/lab/runs/[id] header, right after Keep this variant fails to reach the platform',
  },
  // Hold-out (B3.1): asked once before an act that cannot be undone; refused inline with its closed reason.
  'lab.run.holdout-confirm': {
    status: 'warning',
    surface: 'dialog',
    statusLabel: 'Once only',
    title: 'The hold-out opens once',
    description: 'For these stocks, rule and dates; it cannot be closed again.',
    primary: 'Open once',
    secondary: 'Not now',
    where: '/lab/runs/[id], How sure block, right after Open hold-out is pressed on the kept variant',
  },
  'lab.run.holdout-refused': {
    status: 'warning',
    surface: 'inline',
    statusLabel: 'Warning',
    title: 'Not opened',
    description: '{name}',
    primary: 'See the log',
    where: '/lab/runs/[id], How sure block, after Open hold-out is refused with a closed reason',
  },
  // Deleting asks once and can be taken back for 30 days.
  'lab.delete-confirm': {
    status: 'warning',
    surface: 'dialog',
    statusLabel: 'Confirm',
    title: 'Delete this {list}',
    description: 'Kept in Recently deleted for 30 days; tries still count and coins stay spent.',
    primary: 'Delete',
    secondary: 'Cancel',
    where: '/lab/theses/[id] and /lab/runs/[id], right after Delete thesis or Delete run is pressed',
  },
  'lab.run.holdout-failed': {
    status: 'error',
    surface: 'dialog',
    statusLabel: 'Error',
    title: 'The hold-out didn’t open',
    primary: 'Try again',
    where: '/lab/runs/[id], How sure block, right after Open hold-out fails to reach the platform',
  },
  'lab.run.guards-fail': {
    status: 'warning',
    surface: 'inline',
    statusLabel: 'Warning',
    title: '{count} guards do not hold',
    description: '{list}.',
    primary: 'See the guards',
    where: '/lab/runs/[id], any block: two or more of its guards do not hold',
  },
  // FV-41 (CRITIQUE-FV41-2 N3): every guard that blocks a keep, worst first; guards not run block it too.
  'lab.run.guards-blocking': {
    status: 'warning',
    surface: 'inline',
    statusLabel: 'Warning',
    title: 'A guard does not hold',
    description: '{name} and {count} more.',
    primary: 'See the guards',
    where: '/lab/runs/[id]?tab=checks, above the tally: two or more guards block a keep',
  },
  // Only guards that were not run block the keep, and none does not hold: said as not run, not as a failure.
  'lab.run.guard-not-run': {
    status: 'warning',
    surface: 'inline',
    statusLabel: 'Warning',
    title: 'A guard was not run',
    description: '{name}.',
    primary: 'See the guard',
    where: '/lab/runs/[id]?tab=checks, above the tally: one guard was not run, and it blocks a keep',
  },
  'lab.run.guards-not-run': {
    status: 'warning',
    surface: 'inline',
    statusLabel: 'Warning',
    title: 'A guard was not run',
    description: '{name} and {count} more.',
    primary: 'See the guards',
    where: '/lab/runs/[id]?tab=checks, above the tally: two or more guards were not run, none fails, and they block a keep',
  },
  // The guards do not hold, yet none is named (an old run without guard records): the served reason, never "none asked for".
  'lab.run.guards-unreported': {
    status: 'warning',
    surface: 'inline',
    statusLabel: 'Warning',
    title: 'Guards not reported',
    description: '{name}',
    primary: 'See the guards',
    where: '/lab/runs/[id]?tab=checks, above the tally: the guards do not hold and none is named (guards_incomplete)',
  },
  // The plan action on a locked Checks tab, card or evidence page (C2). Pending a founder ruling
  // against BlockFrame's "no upgrade button": ChecksTab's CHECKS_PLANS_ACTION removes it.
  'lab.run.checks-plans': {
    status: 'locked',
    surface: 'inline',
    statusLabel: 'Locked · plan',
    title: 'Checks on Pro',
    primary: 'See plans',
    where: '/lab/runs/[id]?tab=checks on Free: under the locked tally, and on each locked card',
  },
  'lab.run.luck-locked': {
    status: 'locked',
    surface: 'overlay',
    statusLabel: 'Locked · plan',
    title: 'See how far chance alone gets',
    description: 'On the internal plan.',
    primary: 'See plans',
    where: '/lab/runs/[id]?tab=checks&evidence=luck below the internal plan: over the shape of Could it be luck?',
  },
  'lab.run.universe-today': {
    status: 'empty',
    surface: 'inline',
    statusLabel: 'Empty',
    title: 'Stocks from today’s list',
    description: 'Companies that left the market before today are not in this run.',
    primary: 'See stocks used',
    where: '/lab/runs/[id], Data block: no delisting dates are served, so the universe is today’s list',
  },
  // FO-4: the run read prices older than the latest data (the thesis's evidence of this very run).
  'lab.run.stale': {
    status: 'warning',
    surface: 'inline',
    statusLabel: 'Older prices',
    title: 'Newer prices exist',
    description: 'This run used prices {count} behind the latest.',
    primary: 'Test again',
    where: '/lab/runs/[id], above the tabs: the run read a data snapshot older than the latest',
  },
  'lab.run.failed': {
    status: 'error',
    surface: 'inline',
    statusLabel: 'Error',
    title: 'Run stopped early',
    description: '{name} went back to your allowance.',
    primary: 'Change run',
    secondary: 'Open thesis',
    where: '/lab/runs/[id], a run that failed and was refunded; the stage track marks where',
  },
  'lab.run.failed-kept': {
    status: 'error',
    surface: 'inline',
    statusLabel: 'Error',
    title: 'Run stopped early',
    description: 'No refund was made for this run.',
    primary: 'Change run',
    secondary: 'Contact support',
    where: '/lab/runs/[id], a run that failed without a refund; the stage track marks where',
  },
  'lab.run.cancelled': {
    status: 'empty',
    surface: 'inline',
    statusLabel: 'Empty',
    title: 'Cancelled before any results',
    primary: 'Change run',
    secondary: 'Open thesis',
    where: '/lab/runs/[id], a run the reader cancelled',
  },
  'lab.run.cancel-failed': {
    status: 'error',
    surface: 'dialog',
    statusLabel: 'Error',
    title: 'Run wasn’t cancelled',
    description: 'It is still running.',
    primary: 'Try again',
    where: '/lab/runs/[id], right after Cancel run fails',
  },
  // ---- Model Lab thesis and results unit: end ----
  // ── Listing lifecycle (round 4, listing-states unit; owner of this block only) ──
  // A suspended listing: its current figures are paused for review and its price
  // history stays readable. The hourglass (`empty`) says "nothing now, may return":
  // never `error`, which reads as our fault, and never a promise of a date.
  'company.paused': {
    status: 'empty',
    surface: 'inline',
    statusLabel: 'Paused',
    title: 'Current figures under review',
    primary: 'Find a company',
    where: 'Company Overview: a suspended listing, above the pause and its price history',
  },
  // A listing that is not tracked any more (registry `inactive`, `removed` or `rejected`):
  // it is no longer refreshed, and the contract gives no date or reason, so the state
  // names only that; the history card and the chart date it by its last price.
  'company.ended': {
    status: 'empty',
    surface: 'inline',
    statusLabel: 'Not tracked',
    title: 'No longer updated',
    primary: 'Find a company',
    where: 'Company Overview: a listing that is not tracked, above its history card and price history',
  },
  // A newly listed company: its history is too short for the technical readings.
  'company.technicals.short': {
    status: 'empty',
    surface: 'inline',
    statusLabel: 'Empty',
    title: 'Not enough price history',
    primary: 'Open fundamentals',
    where: 'Company overview, Technicals: a short price history, in place of the technical board',
  },
  // ── End of the listing lifecycle block ──
  // ---------- Model Lab · composer unit (lab.composer.*) ----------
  // Owned by the composer unit (2026-12-01; on /lab and the noun "run" since 2026-12-02): /lab/new. The caller is
  // components/model-lab/Composer.tsx; lib/model-lab/composer-view.ts picks the id.
  // A refused Run is a dialog, right after the reader pressed Run; the Pro gate on
  // Free is an overlay on a made-up run block; everything else is inline, in the
  // block it concerns. `lab.composer.refused.<code>` is
  // keyed by error code; a closed refusal reason the platform may send later
  // (ENG-259) slots in as `lab.composer.refused.<reason>` and wins over the code.

  // Inline: one block of the composer.
  'lab.composer.no-stocks': {
    status: 'empty',
    surface: 'inline',
    statusLabel: 'Empty',
    title: 'No stocks chosen yet',
    description: 'A run on your stocks needs at least two.',
    primary: 'Add a stock',
    where: '/lab/new, "my stocks" with none chosen: Your stocks, in place of the chosen list',
  },
  // R5 D5 (finance-backend #166): the quote refuses a draft whose variants copy each other exactly.
  // Ink warning, inline in Your run, above the findings; {list} is the groups ("v001 = v002 = v003").
  'lab.composer.duplicates': {
    status: 'warning',
    surface: 'inline',
    statusLabel: 'Warning',
    title: 'Some tests repeat each other',
    description: '{count} copy another exactly: {list}.',
    primary: 'Change values',
    where: '/lab/new, Your run: the quote refuses exact copies (refusal duplicate_variants)',
  },
  'lab.composer.stocks.failed': {
    status: 'error',
    surface: 'inline',
    statusLabel: 'Error',
    title: 'Stock search didn’t load',
    primary: 'Try again',
    where: '/lab/new, Your stocks: the ticker list failed to load',
  },
  'lab.composer.prices.no-stocks': {
    status: 'empty',
    surface: 'inline',
    statusLabel: 'Empty',
    title: 'No prices yet',
    description: 'Each stock’s years of prices show here.',
    primary: 'Add a stock',
    where: '/lab/new, Stocks step: Prices on file while the run has no stock, by hand or by rule (ENG-879); drawn with no button, the list beside it offers one',
  },
  'lab.composer.prices.none': {
    status: 'empty',
    surface: 'inline',
    statusLabel: 'Empty',
    title: 'No prices on file',
    description: 'These stocks aren’t in the research data.',
    primary: 'Change stocks',
    where: '/lab/new, Stocks step: Prices on file when the answer has no span for any chosen stock (ENG-888); drawn with no button, the list beside it changes them',
  },
  'lab.composer.prices.failed': {
    status: 'error',
    surface: 'inline',
    statusLabel: 'Error',
    title: 'Prices didn’t load',
    description: 'Your stocks are kept.',
    primary: 'Try again',
    where: '/lab/new, Stocks step: Prices on file when asking the chosen stocks’ prices failed (ENG-888)',
  },
  'lab.composer.no-job': {
    status: 'empty',
    surface: 'inline',
    statusLabel: 'Empty',
    title: 'No job chosen yet',
    description: 'The job sets this.',
    primary: 'Choose a job',
    where: '/lab/new, Target and Rules steps: Classes and Rules on confidence before a job is chosen (ENG-890)',
  },
  'lab.composer.quote.failed': {
    status: 'error',
    surface: 'inline',
    statusLabel: 'Error',
    title: 'The price didn’t load',
    description: 'Your choices are kept.',
    primary: 'Try again',
    where: '/lab/new, Your run: the quote failed, in place of the price and checks',
  },
  'lab.composer.quote.refused': {
    status: 'error',
    surface: 'inline',
    statusLabel: 'Error',
    title: 'This run can’t be priced',
    description: 'One of its settings isn’t accepted as it is; change your last choice.',
    primary: 'See your choices',
    where: '/lab/new, Your run: the quote refused the draft as sent (422), in place of the price and checks; the same draft would only be refused again',
  },
  'lab.composer.quote.refused.too_many_variants': {
    status: 'error',
    surface: 'inline',
    statusLabel: 'Limit reached',
    title: 'Too many variants',
    description: 'Remove some of the values you compare to see the price and checks.',
    primary: 'Change values',
    where: '/lab/new, Your run: the quote refused a draft that names more tests than can be listed (422), in place of the price and checks',
  },
  'lab.composer.pro': {
    status: 'locked',
    surface: 'overlay',
    statusLabel: 'Pro feature',
    title: 'Start runs with Pro',
    description: 'The price, the checks and the run open with Pro.',
    primary: 'See plans',
    where: '/lab/new on a Free account: Your run, over a made-up run block (components/model-lab/composer/RunPreview.tsx) in place of the price, checks and Run',
  },

  // Dialog: right after Run, when the run was refused.
  'lab.composer.refused.quota': {
    status: 'error',
    surface: 'dialog',
    statusLabel: 'Limit reached',
    title: 'Not enough allowance left',
    description: 'Nothing was charged; a smaller run may still fit.',
    primary: 'See plans',
    where: '/lab/new: Run refused for the allowance (402), renewal date not known',
  },
  'lab.composer.refused.quota.dated': {
    status: 'error',
    surface: 'dialog',
    statusLabel: 'Limit reached',
    title: 'Not enough allowance left',
    description: 'Nothing was charged; a smaller run may fit, and your allowance renews {wait}.',
    primary: 'See plans',
    where: '/lab/new: Run refused for the allowance (402), with the period end',
  },
  'lab.composer.refused.internal_cap_exhausted': {
    status: 'error',
    surface: 'dialog',
    statusLabel: 'Limit reached',
    title: 'Not enough left this month',
    description: 'Nothing was charged; a smaller run may still fit.',
    primary: 'Check the run',
    where: '/lab/new: Run refused, the internal month has less left than this run costs (402)',
  },
  'lab.composer.refused.storage_quota_exhausted': {
    status: 'error',
    surface: 'dialog',
    statusLabel: 'Limit reached',
    title: 'Not enough free storage',
    description: 'Nothing was charged; fewer variants may fit, or delete runs and wait 30 days.',
    primary: 'Open your runs',
    where: '/lab/new: Run refused, the results already stored leave too little space for its own (402)',
  },
  'lab.composer.refused.storage_held_by_runs': {
    status: 'error',
    surface: 'dialog',
    statusLabel: 'Limit reached',
    title: 'Runs in progress hold the storage',
    description: 'Nothing was charged; fewer variants may fit, or wait for a run to end.',
    primary: 'Open your runs',
    where: '/lab/new: Run refused, only the space kept for the runs in progress is in the way (402)',
  },
  'lab.composer.refused.run_exceeds_storage': {
    status: 'error',
    surface: 'dialog',
    statusLabel: 'Limit reached',
    title: 'This run is too large',
    description: 'Nothing was charged; compare fewer variants so its results can be stored.',
    primary: 'Check the run',
    where: '/lab/new: Run refused, its results alone need more than the whole storage (402)',
  },
  'lab.composer.refused.too_many_variants': {
    status: 'error',
    surface: 'dialog',
    statusLabel: 'Limit reached',
    title: 'Too many variants',
    description: 'Nothing was charged; remove some of the values you compare.',
    primary: 'Check the run',
    where: '/lab/new: Run refused, the draft names more tests than can be listed (422)',
  },
  'lab.composer.refused.duplicate_variants': {
    status: 'error',
    surface: 'dialog',
    statusLabel: 'Error',
    title: 'Some variants repeat each other',
    description: 'Nothing was charged; remove the values that change nothing.',
    primary: 'Check the run',
    where: '/lab/new: Run refused, two or more variants are the same test (422)',
  },
  'lab.composer.refused.forbidden': {
    status: 'error',
    surface: 'dialog',
    statusLabel: 'No access',
    title: 'Your account can’t start this run',
    description: 'Nothing was charged.',
    primary: 'Open your plan',
    where: '/lab/new: Run refused (403)',
  },
  'lab.composer.refused.internal_research_permission_required': {
    status: 'error',
    surface: 'dialog',
    statusLabel: 'No access',
    title: 'Your role can’t start runs',
    description: 'Nothing was charged; ask an admin if you need to start runs.',
    primary: 'Open your runs',
    where: '/lab/new: Run refused, the reader’s role on the internal plan does not start runs (403)',
  },
  'lab.composer.refused.research_plan_required': {
    status: 'error',
    surface: 'dialog',
    statusLabel: 'No access',
    title: 'This run needs a plan',
    description: 'Nothing was charged; your account has no plan that includes runs.',
    primary: 'See plans',
    where: '/lab/new: Run refused, the subscription names no plan (403)',
  },
  'lab.composer.refused.unavailable': {
    status: 'error',
    surface: 'dialog',
    statusLabel: 'Error',
    title: 'The run couldn’t start',
    description: 'Nothing was charged; try again {wait}.',
    primary: 'Try again',
    where: '/lab/new: Run refused, Model Lab not ready to run it (503)',
  },
  'lab.composer.refused.rate-limited': {
    status: 'error',
    surface: 'dialog',
    statusLabel: 'Error',
    title: 'Too many runs at once',
    description: 'Nothing was charged; try again {wait}.',
    primary: 'Try again',
    where: '/lab/new: Run refused, too many requests (429)',
  },
  'lab.composer.refused.invalid': {
    status: 'error',
    surface: 'dialog',
    statusLabel: 'Error',
    title: 'This run can’t start as set',
    description: 'Nothing was charged; check the list in Your run.',
    primary: 'Check the run',
    where: '/lab/new: Run refused, the draft does not pass (400, 422)',
  },
  'lab.composer.refused.conflict': {
    status: 'error',
    surface: 'dialog',
    statusLabel: 'Error',
    title: 'This run changed',
    description: 'Nothing was charged; start it again to send this version.',
    primary: 'Start again',
    where: '/lab/new: Run refused, the same submission key came with another draft (409)',
  },
  'lab.composer.refused.not-found': {
    status: 'error',
    surface: 'dialog',
    statusLabel: 'Not found',
    title: 'Thesis not in your Model Lab',
    description: 'Nothing was charged.',
    primary: 'Open theses',
    where: '/lab/new (again, edit, reuse): Run refused, the thesis or run is gone (404)',
  },
  'lab.composer.refused.unauthenticated': {
    status: 'invite',
    surface: 'dialog',
    statusLabel: 'Signed out',
    title: 'Sign in again to start',
    description: 'Nothing was charged.',
    primary: 'Sign in',
    where: '/lab/new: Run refused, the session ended (401)',
  },
  'lab.composer.refused.upstream': {
    status: 'error',
    surface: 'dialog',
    statusLabel: 'Error',
    title: 'No answer came back',
    description: 'Trying again won’t charge twice.',
    primary: 'Try again',
    where: '/lab/new: Run sent, answer lost or unknown (the same key is sent again)',
  },
  // FO-3 (the stepper, 2026-12-05): states of the composer drawn from the capabilities.
  'lab.composer.no-stock': {
    status: 'empty',
    surface: 'inline',
    statusLabel: 'Empty',
    title: 'No stock chosen yet',
    primary: 'Add a stock',
    where: '/lab/new, Stocks step, "One stock" with none chosen',
  },
  'lab.composer.no-benchmark-symbol': {
    status: 'empty',
    surface: 'inline',
    statusLabel: 'Empty',
    title: 'No ticker picked yet',
    primary: 'Pick a ticker',
    where: '/lab/new, Target step, benchmark "A ticker" with no symbol picked (ENG-833)',
  },
  'lab.composer.unavailable': {
    status: 'error',
    surface: 'page',
    section: 'Model Lab',
    statusLabel: 'Unavailable',
    title: 'New theses can’t start',
    description: 'The list of choices isn’t open yet.',
    primary: 'Open Lab home',
    where: '/lab/new when the capabilities route answers 404 (an older platform): never a form without its choices',
  },
  'lab.composer.signal-test': {
    status: 'error',
    surface: 'page',
    section: 'Model Lab',
    statusLabel: 'No strategy',
    title: 'Signal tests can’t open here',
    description: 'The form builds a strategy, and a signal test has none.',
    primary: 'Open the thesis',
    secondary: 'New thesis',
    where: '/lab/new from a signal test, or from a thesis that has only signal tests: never a strategy form in its place',
  },
  // The composer starts from a run's settings; these say, above it, that it could not.
  'lab.composer.defaults.unread': {
    status: 'warning',
    surface: 'inline',
    statusLabel: 'Not copied',
    title: 'These are the default settings',
    description: 'The run’s own settings can’t be filled in.',
    primary: 'Open the run',
    where: '/lab/new from a run (Test again, Change run, Edit thesis) whose settings cannot be read or no longer fit today’s choices',
  },
  'lab.composer.defaults.no-run': {
    status: 'warning',
    surface: 'inline',
    statusLabel: 'Not tested',
    title: 'These are the default settings',
    description: 'This thesis has no run to take settings from.',
    primary: 'Open the thesis',
    where: '/lab/new?thesis=<id> for a thesis with no run to take the settings from',
  },
  // ENG-365: Composer6 "Rules on confidence" draws the reader's own last run of the job. Inline, in the chart's place.
  'lab.composer.rules.no-run': {
    status: 'empty',
    surface: 'inline',
    statusLabel: 'Empty',
    title: 'No finished run of this job',
    description: 'Your last run’s daily confidence draws here.',
    primary: 'See your runs',
    where: '/lab/new, Rules step: Rules on confidence when the reader has no completed run of the job (failed, cancelled or running runs do not count)',
  },
  'lab.composer.rules.no-series': {
    status: 'empty',
    surface: 'inline',
    statusLabel: 'Empty',
    title: 'No confidence to draw',
    primary: 'See your runs',
    where: '/lab/new, Rules step: Rules on confidence when the last run of the job has no series to draw (unavailable.rows, a failed variant, no permission); the reason is in data-rules-reason',
  },
  'lab.composer.rules.expired': {
    status: 'empty',
    surface: 'inline',
    statusLabel: 'Empty',
    title: 'Your last run has expired',
    primary: 'See your runs',
    where: '/lab/new, Rules step: Rules on confidence when the newest finished run of the job is past its 30 days of results',
  },
  'lab.composer.rules.failed': {
    status: 'error',
    surface: 'inline',
    statusLabel: 'Error',
    title: 'Your last run didn’t load',
    primary: 'Try again',
    where: '/lab/new, Rules step: reading the last run of the job or its daily calls failed',
  },
  'lab.composer.universe.not-open': {
    status: 'warning',
    surface: 'inline',
    statusLabel: 'Unavailable',
    title: 'Can’t build this list',
    description: 'Pick stocks one by one in My list.',
    primary: 'Use My list',
    where: '/lab/new, Stocks step: a rule kind picked while the resolver is not open (404)',
  },
  'lab.composer.universe.failed': {
    status: 'error',
    surface: 'inline',
    statusLabel: 'Error',
    title: 'The list didn’t load',
    description: 'Your other choices are kept.',
    primary: 'Try again',
    where: '/lab/new, Stocks step: resolving a rule kind failed',
  },
  // ---------- end of lab.composer.* (composer unit) ----------

  // ---------- Account page (account.*) ----------
  // Its parts (components/account/parts) draw these; the page's other words are in lib/account/copy.ts.
  // Asked before an act that ends a way in, a session or an app's access, or gives that access back.
  'account.email.remove-confirm': {
    status: 'warning',
    surface: 'dialog',
    statusLabel: 'Confirm',
    section: 'Email',
    title: 'Remove this email',
    description: 'You can no longer sign in with {name}.',
    primary: 'Remove email',
    secondary: 'Keep it',
    where: 'Account, emails: right after Remove is pressed on an address',
  },
  'account.email.remove-unverified-confirm': {
    status: 'warning',
    surface: 'dialog',
    statusLabel: 'Confirm',
    section: 'Email',
    title: 'Remove this email',
    description: '{name} leaves your account.',
    primary: 'Remove email',
    secondary: 'Keep it',
    where: 'Account, emails: Remove on an address that was never verified',
  },
  'account.devices.others-confirm': {
    status: 'warning',
    surface: 'dialog',
    statusLabel: 'Confirm',
    section: 'Devices',
    title: 'Sign out {count}',
    description: 'This device stays signed in.',
    primary: 'Sign out',
    secondary: 'Cancel',
    where: 'Account, devices: right after Sign out everywhere else is pressed',
  },
  'account.google.unlink-confirm': {
    status: 'warning',
    surface: 'dialog',
    statusLabel: 'Confirm',
    section: 'Google',
    title: 'Unlink Google',
    description: 'Your password still signs you in.',
    primary: 'Unlink',
    secondary: 'Keep it',
    where: 'Account, ways in: right after Unlink is pressed, when a password is set',
  },
  'account.google.unlink-unfinished-confirm': {
    status: 'warning',
    surface: 'dialog',
    statusLabel: 'Confirm',
    section: 'Google',
    title: 'Unlink Google',
    description: 'This link was never finished.',
    primary: 'Unlink',
    secondary: 'Keep it',
    where: 'Account, ways in: Unlink on a Google link that did not finish',
  },
  'account.connection.block-confirm': {
    status: 'warning',
    surface: 'dialog',
    statusLabel: 'Confirm',
    section: 'AI app',
    title: 'Block this app',
    description: '{name} stops reading Vesconte until you allow it again.',
    primary: 'Block',
    secondary: 'Cancel',
    where: 'Account, AI: right after Block is pressed on a connection',
  },
  'account.connection.allow-confirm': {
    status: 'warning',
    surface: 'dialog',
    statusLabel: 'Confirm',
    section: 'AI app',
    title: 'Allow this app again',
    description: 'This accepts again every permission {name} still holds.',
    primary: 'Allow again',
    secondary: 'Cancel',
    where: 'Account, AI: right after Allow again is pressed on a blocked connection',
  },
  'account.key.remove-confirm': {
    status: 'warning',
    surface: 'dialog',
    statusLabel: 'Confirm',
    section: 'API key',
    title: 'Remove your {name} API key',
    description: 'It still works at {name} until you revoke it there.',
    primary: 'Remove key',
    secondary: 'Keep it',
    where: 'Account, AI: right after Remove is pressed on a saved key',
  },

  // A press that did not go through.
  'account.google.no-password': {
    status: 'error',
    surface: 'dialog',
    statusLabel: 'Password needed',
    section: 'Google',
    title: 'Set a password first',
    description: 'Then you can unlink Google.',
    primary: 'Set password',
    where: 'Account, ways in: right after Unlink is pressed, when no password is set',
  },
  'account.primary.failed': {
    status: 'error',
    surface: 'dialog',
    statusLabel: 'Error',
    section: 'Email',
    title: 'Your primary email didn’t change',
    primary: 'Try again',
    where: 'Account, emails: Make primary, when it fails',
  },
  'account.google.failed': {
    status: 'error',
    surface: 'dialog',
    statusLabel: 'Error',
    section: 'Google',
    title: 'Google wasn’t linked',
    primary: 'Try again',
    where: 'Account, ways in: Link Google, when it fails',
  },
  'account.device.failed': {
    status: 'error',
    surface: 'dialog',
    statusLabel: 'Error',
    section: 'Devices',
    title: 'The device is still signed in',
    primary: 'Try again',
    where: 'Account, devices: Sign out on one device, when it fails',
  },
  'account.sign-out.failed': {
    status: 'error',
    surface: 'dialog',
    statusLabel: 'Error',
    section: 'Account',
    title: 'You are still signed in',
    primary: 'Try again',
    where: 'Account: Sign out, when it fails',
  },

  // A block whose read failed or holds nothing.
  'account.devices.failed': {
    status: 'error',
    surface: 'inline',
    statusLabel: 'Error',
    title: 'Your devices didn’t load',
    primary: 'Try again',
    where: 'Account, devices: the list, when the read fails or comes back without this device',
  },
  'account.connections.failed': {
    status: 'error',
    surface: 'inline',
    statusLabel: 'Error',
    title: 'Your AI apps didn’t load',
    primary: 'Try again',
    where: 'Account, AI: the app block, when its read fails',
  },
  'account.keys.failed': {
    status: 'error',
    surface: 'inline',
    statusLabel: 'Error',
    title: 'Your API keys didn’t load',
    primary: 'Try again',
    where: 'Account, AI: the key block, when its read fails',
  },
  'account.connections.empty': {
    status: 'empty',
    surface: 'inline',
    statusLabel: 'Empty',
    title: 'No app has signed in',
    where: 'Account, AI: the app block before the first connection',
  },
  'account.keys.empty': {
    status: 'empty',
    surface: 'inline',
    statusLabel: 'Empty',
    title: 'No API key saved',
    primary: 'Add API key',
    where: 'Account, AI: the key block before the first key',
  },
  // ---------- end of the account page's block ----------
} as const satisfies Record<string, StateCopy>

export type StateId = keyof typeof STATE_COPY
/** The states with something to press: every one but an account no AI app has signed in to, which starts in the app. */
export type ActionStateId = { [Id in StateId]: (typeof STATE_COPY)[Id] extends { primary: string } ? Id : never }[StateId]

export type StateParams = { ticker?: string; count?: number | string; list?: string; name?: string; wait?: string; sector?: string; day?: string }

export type ResolvedStateCopy = Omit<StateCopy, 'where' | 'primary'> & { id: StateId; primary: string }
/** The same, for a state that may have nothing to press. */
export type ResolvedAnyStateCopy = Omit<ResolvedStateCopy, 'primary'> & Pick<StateCopy, 'primary'>

function fill(text: string, params: StateParams): string {
  return text.replace(/\{(ticker|count|list|name|wait|sector|day)\}/g, (match, key: keyof StateParams) => {
    const value = params[key]
    if (value === undefined || value === '') throw new Error(`State copy needs {${key}}`)
    return String(value)
  })
}

/** The catalog entry with its placeholders filled. A missing value throws, never prints a placeholder. */
export function stateCopy(id: ActionStateId, params?: StateParams): ResolvedStateCopy
export function stateCopy(id: StateId, params?: StateParams): ResolvedAnyStateCopy
export function stateCopy(id: StateId, params: StateParams = {}): ResolvedAnyStateCopy {
  const { where: _where, ...entry } = STATE_COPY[id] as StateCopy
  void _where
  return {
    ...entry,
    id,
    title: fill(entry.title, params),
    description: entry.description === undefined ? undefined : fill(entry.description, params),
    offer: entry.offer && params.sector && params.count ? { ...entry.offer, title: fill(entry.offer.title, params) } : undefined,
  }
}

/** The five statuses and four surfaces, in the order the gallery and the docs show them. */
export const PROMPT_STATUSES: readonly PromptStatus[] = ['invite', 'locked', 'error', 'empty', 'warning']
export const PROMPT_SURFACES: readonly PromptSurface[] = ['dialog', 'page', 'inline', 'overlay']

/* ---------- Account: deletion request (founder FV-21, 2026-12-01) ----------
 * Not a state, so no PromptPanel: the row of the account page while the backend
 * does not delete accounts, or refuses this one. Never Clerk's self-serve delete:
 * deleting the Clerk user alone left a paid plan billing and the account's data in
 * place. The words of the deletion itself are in `lib/account/copy.ts`.
 * `{email}` is the support address; the subject and body name the account ID
 * only. One month to answer is what the GDPR asks. Budgets: title and button 1–3 words, the line one sentence. */
export const ACCOUNT_DELETION_COPY = {
  title: 'Delete account',
  action: 'Request deletion',
  line: 'Opens an email to {email}, answered within one month.',
  subject: 'Delete my Vesconte account ({id})',
  body: 'Account ID: {id}',
} as const

/* ---------- Model Lab composer: the wait before Try again is over ----------
 * Not a state, so no PromptPanel: one sentence for a screen reader, spoken once when
 * the countdown on a refused run's Try again ends. Never drawn. */
export const COMPOSER_WAIT_COPY = {
  over: 'You can try again now.',
} as const

/* ---------- Model Lab composer: the allowance's state ----------
 * Not a state panel: the words beside the allowance when the backend says it is used up,
 * or when an admin's internal budget has not been set up. A balance that cannot be read
 * for any other reason uses the site's one term, `MISSING_REASON.notAvailableNow`. */
export const QUOTA_COPY = {
  exhausted: 'Used up',
  notSetUp: 'Not set up yet',
} as const
