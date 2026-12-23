import 'server-only'
import type { HeaderMenuTileData } from '../components/header-menu/header-menus'
import { ALERTS_PATH, LAB_BASE, LAB_TITLE } from './model-lab/ia'
import { openLinks } from './surface-access'

/**
 * The account menu's destinations behind a feature. They stay on the server: a browser gets
 * one only when its page is open to the account (`GET /api/navigation`), so no other page
 * carries a link to a closed one. The menu lists them after its own destinations.
 *
 * Alerts are a site place, `/alerts`, listed only there; the Model Lab produces them and links
 * into it filtered. No counts: no contract serves one.
 */
export const FEATURE_LINKS = {
  alerts: { label: 'Alerts', href: ALERTS_PATH, description: 'Thesis and panel changes', glyph: 'alerts' },
  lab: { label: LAB_TITLE, href: LAB_BASE, description: 'Test ideas on history', glyph: 'lab' },
} as const satisfies Record<string, HeaderMenuTileData>

/** The ones open to the current reader, or why there is no list. */
export async function openFeatureLinks(): Promise<readonly HeaderMenuTileData[] | 'signed-out' | 'unavailable'> {
  return openLinks(Object.values(FEATURE_LINKS))
}
