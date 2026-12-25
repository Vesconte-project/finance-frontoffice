import 'server-only'
import { auth } from '@clerk/nextjs/server'
import { redirect, unstable_rethrow } from 'next/navigation'
import { isLockedDetail } from './account/closing'
import type { AccountDeletion, Read } from './account/model'
import { standingRemoval, type ClosingAnswer } from './account/removals'
import { isAccountClosing, PlatformError } from './platform-client'
import { NoActiveAccount, platformEnabled, platformIdentity } from './platform-server'
import { readRemovals } from './removals'

/**
 * Whether the backend deletes accounts yet. Until its table is installed it answers 503, and an
 * older one has no such route: the reader then writes to support, as before.
 */
export async function readDeletion(): Promise<Read<AccountDeletion>> {
  try {
    if (!platformEnabled()) return { status: 'ready', value: 'support' }
    const { request } = await platformIdentity()
    const removals = standingRemoval(await readRemovals(request))
    return removals === undefined ? { status: 'failed' } : { status: 'ready', value: 'here' }
  } catch (error) {
    unstable_rethrow(error)
    const known = error instanceof PlatformError && !(error instanceof NoActiveAccount) && !isAccountClosing(error)
    // 403: an account the team locked. Only support can do anything about that one.
    return known && [403, 404, 503].includes(error.status) ? { status: 'ready', value: 'support' } : { status: 'failed' }
  }
}

/** The status of the account decides, never the list of requests (`accountCloses`). An open account has no such page. */
export async function readClosing(): Promise<ClosingAnswer> {
  const answer = await askClosing()
  if (answer === 'open') redirect('/account')
  return answer
}

async function askClosing(): Promise<ClosingAnswer | 'open'> {
  try {
    if (!platformEnabled()) return { state: 'failed' }
    const { orgId } = await auth()
    const { account, request } = await platformIdentity()
    // An organization's session is refused outright while the reader's own account is closed.
    if (orgId || account.status === 'active') return 'open'
    const removal = standingRemoval(await readRemovals(request))
    if (!removal) return { state: 'failed' }
    const { id, eraseAfter, state } = removal
    return state === 'waiting' ? { state, id, eraseAfter: Date.parse(eraseAfter) > Date.now() ? eraseAfter : null } : { state }
  } catch (error) {
    unstable_rethrow(error)
    if (isAccountClosing(error)) return { state: 'elsewhere' }
    return { state: error instanceof PlatformError && isLockedDetail(error.detail) ? 'locked' : 'failed' }
  }
}
