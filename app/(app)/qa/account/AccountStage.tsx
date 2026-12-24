'use client'

import { useMemo, useState, useSyncExternalStore } from 'react'
import { useRouter } from 'next/navigation'
import AccountPage from '@/components/account/AccountPage'
import type { AccountActions, AccountSection } from '@/lib/account/model'
import type { AccountState } from '@/lib/qa/account-sample'
import { fakeAccount, type FakeAccount, type ForcedAnswer } from './fake-account'

type Props = Readonly<{
  state: AccountState
  forced: ForcedAnswer | null
  section: AccountSection
  base: string
  query: string
}>

/*
 * A section is its own address, so moving between two of them mounts the page
 * again. The browser keeps each account by its address until a reload, and a name
 * changed in one section is still changed in the next. The server keeps nothing.
 */
const kept = new Map<string, FakeAccount>()

function accountFor(key: string, state: AccountState, forced: ForcedAnswer | null): FakeAccount {
  const known = kept.get(key)
  if (known) return known
  const account = fakeAccount(state, { forced })
  if (typeof window !== 'undefined') kept.set(key, account)
  return account
}

/** The product's own account page on a made-up account whose actions work. */
export default function AccountStage({ state, forced, section, base, query }: Props) {
  const router = useRouter()
  const key = `${base}${query}`
  const [account] = useState(() => accountFor(key, state, forced))
  const model = useSyncExternalStore(account.subscribe, account.read, account.read)
  const actions = useMemo<AccountActions>(() => ({
    ...account.actions,
    // The product goes to the homepage; the gallery goes to its list, with a new account next time.
    signOut: async () => {
      const result = await account.actions.signOut()
      if (result.ok) {
        kept.delete(key)
        router.push('/qa/account')
      }
      return result
    },
    deleteAccount: async () => {
      const result = await account.actions.deleteAccount()
      if (result.ok) window.location.replace('/qa/account/closing?state=waiting')
      return result
    },
  }), [account, key, router])
  return <AccountPage model={model} actions={actions} section={section} base={base} query={query} />
}
