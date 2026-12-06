import { ALERTS_PATH, LAB_BASE, LAB_TITLE } from '../../lib/model-lab/ia'

/** The static mark beside each destination (HeaderMenuGlyph). */
export type HeaderMenuGlyphName =
  | 'long-term'
  | 'income'
  | 'short-term'
  | 'week'
  | 'calendar'
  | 'watchlist'
  | 'research'
  | 'alerts'
  | 'lab'

export type HeaderMenuTileData = {
  label: string
  href: string
  /** What the destination holds, in at most four words. */
  description: string
  /** Its static mark (HeaderMenuGlyph). */
  glyph: HeaderMenuGlyphName
}

export type HeaderMenuData = {
  key: string
  label: string
  /** Where the intro card's link goes. */
  href: string
  /** The intro card link's words; "View" when unset. */
  hrefLabel?: string
  blurb?: string
  tiles: HeaderMenuTileData[]
  /* The account menu: the intro names the viewer, and on phones it is a row
     like the destinations under it, led by the viewer's mark. */
  kind?: 'account'
  /** The signed-in viewer's email or username, shown in the account menu. */
  identity?: string
  /** The viewer's mark, as the header's account trigger draws it. */
  avatar?: HeaderAvatar
}

/** The account trigger's picture: the photo the viewer chose, else an initial. */
export type HeaderAvatar = { initial: string; imageUrl?: string }

export const HEADER_MENUS: HeaderMenuData[] = [
  {
    key: 'today',
    label: 'Today',
    // The market menu. The viewer's own area is the account menu, so this
    // menu's View link opens the free weekly ranking, not /dashboard.
    href: '/picks/weekly',
    blurb: 'The market changes every day. The kind of investor you are does not. Start there.',
    // The three readings are one measurement seen from three horizons, not three
    // weightings of one score — short term barely touches the axes the other two
    // live on.
    tiles: [
      { label: 'Long term', href: '/picks/long-term', description: 'Balance sheet, price, growth', glyph: 'long-term' },
      { label: 'Income', href: '/picks/income', description: 'Yield the cash covers', glyph: 'income' },
      { label: 'Short term', href: '/picks/short-term', description: 'Trend and momentum', glyph: 'short-term' },
      { label: 'This week', href: '/picks/weekly', description: 'Top ten, one sector', glyph: 'week' },
      { label: 'Calendar', href: '/calendar', description: 'Earnings, dividends, macro dates', glyph: 'calendar' },
    ],
  },
]

/** A header destination with one place behind it: a link, not a menu. */
export type HeaderLinkData = { key: string; label: string; href: string }

export const HEADER_LINKS: HeaderLinkData[] = [
  { key: 'correlation', label: 'Correlation', href: '/markets/network' },
]

/* Alerts are a site place, `/alerts`, listed only there; the Model Lab produces them
   and links into it filtered. No counts: no contract serves one, and fetching each
   list from the header to count it would add requests to every signed-in page.
   Both addresses come from lib/model-lab/ia.ts. */
export const ACCOUNT_MENU_TILES: HeaderMenuTileData[] = [
  { label: 'Watchlist', href: '/dashboard/watchlist', description: 'Companies you follow', glyph: 'watchlist' },
  { label: 'Research', href: '/dashboard/research', description: 'Saved AI research', glyph: 'research' },
  { label: 'Alerts', href: ALERTS_PATH, description: 'Thesis and panel changes', glyph: 'alerts' },
  { label: LAB_TITLE, href: LAB_BASE, description: 'Test ideas on history', glyph: 'lab' },
]

/**
 * The account menu. `identity` is the viewer's email or username, when Clerk has
 * one. Signing out lives on the account page, not here: a press meant for a
 * destination never ends the session (founder, 2026-12-06).
 */
export function accountMenu(identity?: string, avatar?: HeaderAvatar): HeaderMenuData {
  return {
    key: 'account',
    label: 'Account',
    href: '/account',
    hrefLabel: 'Manage account',
    identity: identity?.trim() || undefined,
    avatar,
    tiles: ACCOUNT_MENU_TILES,
    kind: 'account',
  }
}
