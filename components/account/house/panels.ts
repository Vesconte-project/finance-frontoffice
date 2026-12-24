import { ACCOUNT_COPY } from '@/lib/account/copy'
import { countOf } from '@/lib/account/facts'
import { ACCOUNT_SECTIONS, sectionHref, type AccountModel, type AccountSection } from '@/lib/account/model'

/** The five panels, in the order they are read. */
export const PANELS = ['plan', 'appearance', 'security', 'connections', 'data'] as const
/** On a phone the theme comes after who can get in, for the eye, the keyboard and a screen reader alike. */
export const PANELS_ON_A_PHONE = ['plan', 'security', 'appearance', 'connections', 'data'] as const
export type PanelKey = (typeof PANELS)[number]
type PanelSection = Exclude<AccountSection, 'overview'>

export const PANEL_TITLES: Readonly<Record<PanelKey, string>> = {
  plan: ACCOUNT_COPY.sections.plan,
  appearance: 'Appearance',
  security: ACCOUNT_COPY.sections.security,
  connections: ACCOUNT_COPY.sections.connections,
  data: ACCOUNT_COPY.data,
}

export const isPanel = (value: string): value is PanelKey => (PANELS as readonly string[]).includes(value)
/** Three panels have an address of their own; the other two are places on the overview. */
const hasAddress = (panel: PanelKey): panel is PanelSection => (ACCOUNT_SECTIONS as readonly string[]).includes(panel)

export function panelHref(panel: PanelKey, base: string, query: string): string {
  return hasAddress(panel) ? sectionHref(base, panel, query) : `${sectionHref(base, 'overview', query)}#${panel}`
}

/** The section of an address under this page, the gallery's or the product's. Null when it is not one. */
export function sectionAt(pathname: string | null, base: string): AccountSection | null {
  if (pathname === base) return 'overview'
  const rest = pathname?.startsWith(`${base}/`) ? pathname.slice(base.length + 1) : null
  return ACCOUNT_SECTIONS.find((section) => section !== 'overview' && section === rest) ?? null
}

/** The panel an address asks for: its section's, or on the overview the one its `#` names. Null is the page's top. */
export function panelAt(section: AccountSection, hash: string): PanelKey | null {
  if (section !== 'overview') return section
  const asked = hash.replace(/^#/, '')
  return isPanel(asked) && !hasAddress(asked) ? asked : null
}

/**
 * What Security holds, in a word or two, while it is folded on a phone. What waits for the reader
 * comes first: an address to verify is said before the number of devices.
 */
export function securityState({ person, signIn, devices }: Pick<AccountModel, 'person' | 'signIn' | 'devices'>): string {
  const waiting = person.emails.filter((email) => !email.verified).length
  if (waiting > 0) return `${waiting} to verify`
  if (signIn.google && !signIn.google.verified) return ACCOUNT_COPY.google.notFinished
  if (devices.status === 'ready') return countOf(devices.value.length, 'device')
  return devices.status === 'failed' ? 'Not loaded' : 'Loading'
}

export function companies(count: number): string {
  if (count === 0) return 'No companies'
  return `${count.toLocaleString('en-US')} ${count === 1 ? 'company' : 'companies'}`
}
