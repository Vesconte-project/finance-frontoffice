/*
 * An account whose reader asked to delete it is closed until then, and every signed-in part of the
 * site leads to the one page where it can still be kept. No import here: the star on every company's
 * page carries this file.
 */

/** What every session route of the backend answers while the reader's account is closed (`detail` of a 403). */
export const ACCOUNT_CLOSING = 'account_closing'

/** Until when it can be kept, and the button that keeps it (`app/(app)/account/closing`). */
export const ACCOUNT_CLOSING_PATH = '/account/closing'

/** The same answer in the browser, as the site's own routes pass it on. */
export function saysAccountClosing(status: number, body: unknown): boolean {
  return status === 403 && (body as { detail?: unknown } | null)?.detail === ACCOUNT_CLOSING
}

/** The account, or the person, is locked by the team: the two sentences of finance-backend `platform_authorization.py`. */
export const isLockedDetail = (detail: unknown): boolean =>
  detail === 'Account access is unavailable' || detail === 'User is unavailable'

/** Long enough for a slow answer; after it nobody knows. */
const ASK_LIMIT_MS = 15_000

/**
 * Whether the reader's own account is closed; null when that cannot be read. `GET /v1/me` alone
 * decides it, never the list of requests: one still stands there after the team opens an account by hand.
 */
export async function accountCloses(ask: (path: string, init: RequestInit) => Promise<Response>): Promise<boolean | null> {
  try {
    const response = await ask('/api/platform/me', { credentials: 'same-origin', cache: 'no-store', signal: AbortSignal.timeout(ASK_LIMIT_MS) })
    const body = (await response.json()) as { accounts?: ReadonlyArray<{ type?: unknown; status?: unknown }> }
    // A session in an organization is refused; the reader's own says it in the account.
    if (saysAccountClosing(response.status, body)) return true
    if (!response.ok || !Array.isArray(body.accounts)) return null
    return body.accounts.some(({ type, status }) => type === 'personal' && status === 'closing')
  } catch {
    return null
  }
}

/** Asked once, before something that a closed account could not use: the page goes, or nothing happens. */
export async function leaveIfAccountCloses(): Promise<void> {
  if (await accountCloses((path, init) => fetch(path, init))) await goToClosingPage()
}

/**
 * For a press on a page opened before the account closed: the page goes, so there is nothing to
 * answer, and whatever waits for the press keeps waiting until then.
 */
export function goToClosingPage(): Promise<never> {
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- a full load of the page, not a move within the site
  window.location.assign(ACCOUNT_CLOSING_PATH)
  return new Promise<never>(() => {})
}
