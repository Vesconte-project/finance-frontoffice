import { ACCOUNT_COPY } from './copy'
import type { AccountSection } from './model'

/*
 * What an address under `/account` opens. Until this page replaced it, Clerk's own profile was
 * mounted here and drew pages of its own: `billing` (with `plans`, `credit-history`,
 * `statement/…` and `payment-attempt/…` under it) and `api-keys`, both off in production but
 * reachable. A kept bookmark lands on the section that answers the same question.
 */
type AccountAddress =
  | Readonly<{ section: AccountSection; moved: false }>
  /** An address Clerk's profile used: go to this section's own. */
  | Readonly<{ section: AccountSection; moved: true }>

const SECTIONS: Readonly<Record<string, AccountSection>> = { security: 'security', connections: 'connections', plan: 'plan' }
const MOVED: Readonly<Record<string, AccountSection>> = { billing: 'plan', 'api-keys': 'connections' }

/** Null when there is no such page. `rest` is what follows `/account`. */
export function accountAddress(rest: readonly string[] = []): AccountAddress | null {
  const [first, ...below] = rest
  if (first === undefined) return { section: 'overview', moved: false }
  if (Object.hasOwn(MOVED, first)) return { section: MOVED[first], moved: true }
  return below.length === 0 && Object.hasOwn(SECTIONS, first) ? { section: SECTIONS[first], moved: false } : null
}

/** The section a path of this page is at, for the browser: `/account/security` → `security`. */
export function sectionOfPath(pathname: string): AccountSection {
  return accountAddress(pathname.split('/').filter(Boolean).slice(1))?.section ?? 'overview'
}

/** What the tab says at a section, without the brand. The section first, because a tab shows only the start: "Security, Account". */
export function accountTitle(section: AccountSection): string {
  return section === 'overview' ? 'Account' : `${ACCOUNT_COPY.sections[section]}, Account`
}
