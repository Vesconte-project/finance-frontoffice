/** The static mark beside each destination (HeaderMenuGlyph). */
export type HeaderMenuGlyphName =
  | 'long-term'
  | 'income'
  | 'short-term'
  | 'week'
  | 'calendar'
  | 'companies'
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
  /** Of a destination behind a feature: in Today for every reader. Unset, it is in the account menu of a reader who has one. */
  menu?: 'today'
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

/**
 * The site's menus, apart from the account's. `featureLinks`, the destinations behind a feature
 * that this reader can reach, come last in Today: all of them for a visitor, who has no other
 * menu, and for an account those that need none (`menu`).
 */
export function siteMenus(featureLinks: readonly HeaderMenuTileData[], signedIn: boolean): HeaderMenuData[] {
  const links = signedIn ? featureLinks.filter((link) => link.menu === 'today') : featureLinks
  if (links.length === 0) return HEADER_MENUS
  return HEADER_MENUS.map((menu) => (menu.key === 'today' ? { ...menu, tiles: [...menu.tiles, ...links] } : menu))
}

/** A header destination with one place behind it: a link, not a menu. */
export type HeaderLinkData = { key: string; label: string; href: string }

export const HEADER_LINKS: HeaderLinkData[] = [
  { key: 'correlation', label: 'Correlation', href: '/markets/network' },
]

/* What every signed-in reader has. A destination behind a feature is not written here,
   where every browser would receive it: lib/navigation.ts holds those, and the menu adds
   the ones the server lists for the account (feature-links.ts). No counts: no contract
   serves one, and fetching each list from the header to count it would add requests to
   every signed-in page. */
export const ACCOUNT_MENU_TILES: HeaderMenuTileData[] = [
  { label: 'Watchlist', href: '/dashboard/watchlist', description: 'Companies you follow', glyph: 'watchlist' },
  { label: 'Research', href: '/dashboard/research', description: 'Saved AI research', glyph: 'research' },
]

/** The account's destinations: its own, then those behind a feature that is open to it and that Today does not have. */
export function accountTiles(featureLinks: readonly HeaderMenuTileData[]): HeaderMenuTileData[] {
  return [...ACCOUNT_MENU_TILES, ...featureLinks.filter((link) => link.menu !== 'today')]
}

/**
 * The account menu. `identity` is the viewer's email or username, when Clerk has
 * one. Signing out lives on the account page, not here: a press meant for a
 * destination never ends the session (founder, 2026-12-06). `featureLinks` are the
 * destinations behind a feature that are open to this account.
 */
export function accountMenu(identity?: string, avatar?: HeaderAvatar, featureLinks: readonly HeaderMenuTileData[] = []): HeaderMenuData {
  return {
    key: 'account',
    label: 'Account',
    href: '/account',
    hrefLabel: 'Manage account',
    identity: identity?.trim() || undefined,
    avatar,
    tiles: accountTiles(featureLinks),
    kind: 'account',
  }
}
