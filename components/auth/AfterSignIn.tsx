'use client'

import { useEffect } from 'react'
import { useAuth } from '@clerk/nextjs'
import { ACCOUNT_CLOSING_PATH, accountCloses, goToClosingPage } from '@/lib/account/closing'

/*
 * A reader whose account waits to be deleted signs in to keep it, and sign-in takes them back to the
 * page they came from. Every signed-in page sends them on to `/account/closing`; a market page
 * answers them as a visitor and says nothing. So passing by sign-in leaves a mark, and the first
 * page after it asks once. No other page view asks.
 */
const MARK = 'vesconte:after-sign-in'

/** Mounted by the sign-in and sign-up pages. */
export function MarkSignIn() {
  useEffect(() => {
    try {
      window.sessionStorage.setItem(MARK, '1')
    } catch {
      // Storage is off: the closed account is still met on every signed-in page.
    }
  }, [])
  return null
}

function takeMark(): boolean {
  try {
    const marked = window.sessionStorage.getItem(MARK) !== null
    window.sessionStorage.removeItem(MARK)
    return marked
  } catch {
    return false
  }
}

/** Mounted by every page of the app. The mark is gone before the question, so it never goes round. */
export function AfterSignIn() {
  const { isSignedIn } = useAuth()
  useEffect(() => {
    if (!isSignedIn || !takeMark() || window.location.pathname === ACCOUNT_CLOSING_PATH) return
    void accountCloses((path, init) => fetch(path, init)).then((closes) => (closes ? goToClosingPage() : undefined))
  }, [isSignedIn])
  return null
}
