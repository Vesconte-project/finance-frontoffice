export type HeaderMenuTileData = {
  label: string
  href: string
  /** A few words on what the destination holds. Only the account tiles carry one. */
  description?: string
}

export type HeaderMenuData = {
  key: string
  label: string
  href: string
  blurb?: string
  tiles: HeaderMenuTileData[]
  /* The account menu swaps the text tile's single View link for the two account
     actions, which are Clerk calls rather than routes. */
  kind?: 'account'
  /** The signed-in viewer's email or username, shown in the account menu. */
  identity?: string
}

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
      { label: 'Long term', href: '/picks/long-term' },
      { label: 'Income', href: '/picks/income' },
      { label: 'Short term', href: '/picks/short-term' },
      { label: 'This week', href: '/picks/weekly' },
      { label: 'Calendar', href: '/calendar' },
    ],
  },
  {
    key: 'correlation',
    label: 'Correlation',
    href: '/markets/network',
    blurb: 'Which companies move together, week by week.',
    // Only destinations that exist. Pairs and Sectors pointed at /markets, which
    // has neither.
    tiles: [
      { label: 'Network', href: '/markets/network' },
      { label: 'Signals', href: '/screener' },
    ],
  },
]

/* Alerts are Model Lab's: the only alerts the product produces. No counts: no
   contract serves one, and fetching each list from the header to count it
   would add requests to every signed-in page. */
export const ACCOUNT_MENU_TILES: HeaderMenuTileData[] = [
  { label: 'Watchlist', href: '/dashboard/watchlist', description: 'Companies you follow' },
  { label: 'Research', href: '/dashboard/research', description: 'Saved AI research' },
  { label: 'Alerts', href: '/models/alerts', description: 'Thesis and panel changes' },
  { label: 'Model Lab', href: '/models', description: 'Test ideas on history' },
]

/** The account menu. `identity` is the viewer's email or username, when Clerk has one. */
export function accountMenu(identity?: string): HeaderMenuData {
  return {
    key: 'account',
    label: 'Account',
    href: '/dashboard/watchlist',
    identity: identity?.trim() || undefined,
    tiles: ACCOUNT_MENU_TILES,
    kind: 'account',
  }
}
