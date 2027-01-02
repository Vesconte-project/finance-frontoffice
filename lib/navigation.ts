import 'server-only'
import type { HeaderMenuTileData } from '../components/header-menu/header-menus'
import { ALERTS_PATH, LAB_BASE, LAB_TITLE } from './model-lab/ia'
import { openLinks } from './surface-access'

/**
 * The menu destinations behind a feature. They stay on the server: a browser gets one only when
 * its page is open to the account, whatever its plan, or, with no session, released
 * (`GET /api/navigation`), so no other page carries a link to a closed one. The account menu lists them after its own
 * destinations; a visitor, who has no account menu, finds them at the end of Today. A destination that needs no
 * account (`menu: 'today'`) is there for every reader.
 *
 * They are only in menus, which ask when they open, and in the two examples of the homepage
 * (`homeLabLinks`). The footer is on every page and the marketing pages are written once for
 * everyone, so a link there would need a request on each page view; the sitemap lists only pages that need no account.
 *
 * Alerts are a site place, `/alerts`, listed only there; the Model Lab produces them and no Lab
 * page links to them. No counts: no contract serves one.
 */
export const FEATURE_LINKS = {
  companies: { label: 'Companies', href: '/companies', description: 'Your figures, your order', glyph: 'companies', menu: 'today' },
  alerts: { label: 'Alerts', href: ALERTS_PATH, description: 'Thesis and panel changes', glyph: 'alerts' },
  lab: { label: LAB_TITLE, href: LAB_BASE, description: 'Test ideas on history', glyph: 'lab' },
} as const satisfies Record<string, HeaderMenuTileData>

/** The two buttons of the homepage that lead into the Model Lab. The page is made for each request, so it asks with them. */
const HOME_LAB_LINKS = [{ key: 'write', href: '/lab/new/money' }, { key: 'models', href: '/lab/models' }] as const

/** Where they lead for the current reader; without the ones that are closed, or whose answer could not be read. */
export async function homeLabLinks(): Promise<Partial<Record<(typeof HOME_LAB_LINKS)[number]['key'], string>>> {
  const links = await openLinks(HOME_LAB_LINKS)
  return typeof links === 'string' ? {} : Object.fromEntries(links.map(({ key, href }) => [key, href]))
}

/** The ones the current reader can reach, or why there is no list. */
export async function openFeatureLinks(): Promise<readonly HeaderMenuTileData[] | 'signed-out' | 'unavailable'> {
  return openLinks(Object.values(FEATURE_LINKS))
}
