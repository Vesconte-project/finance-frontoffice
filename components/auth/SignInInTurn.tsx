'use client'

import { startTransition, useLayoutEffect } from 'react'
import { useClerk } from '@clerk/nextjs'

type Clerk = ReturnType<typeof useClerk>
type Told = (status: Clerk['status']) => void

const inTurn = new WeakSet<Clerk>()

/**
 * From here on who asks to be told of the sign-in's state is told in a transition. The provider of Clerk (read in @clerk/react 6.12.2, and
 * the same in 6.22.4) asks for it with `clerk.on('status', setClerkStatus)` and lets nobody change how: so `on` and `off` are ours.
 * One that is not there, or has another event, is left as it is.
 *
 * Its hooks hear of a change from `addListener`, and ask not to be told when they begin to listen. They are, here: the first that is
 * known of the reader would otherwise come to them with that context alone, as late as the slowest part of the page.
 * e2e/sign-in-start.spec.ts fails when a new version goes another way.
 */
function takeTurns(clerk: Clerk) {
  const { on, off, addListener } = clerk
  if (inTurn.has(clerk) || typeof on !== 'function' || typeof off !== 'function' || typeof addListener !== 'function') return
  inTurn.add(clerk)
  const turns = new Map<Told, Told>()
  const turned = (tell: Told) => {
    const turn = turns.get(tell) ?? ((status) => startTransition(() => tell(status)))
    // The sign-in gives its listeners over to its script once that has come: one that has its turn keeps it.
    turns.set(tell, turn).set(turn, turn)
    return turn
  }
  clerk.addListener = (tell) => addListener(tell)
  clerk.on = (event, tell, options) => on(event, event === 'status' ? turned(tell) : tell, options)
  clerk.off = (event, tell) => off(event, event === 'status' ? turns.get(tell) ?? tell : tell)
}

/**
 * Lets the page that the server sent stand when the sign-in starts, fails or comes back. Its provider is around the whole site and
 * changes its context each time. To an ordinary change of that kind React answers by drawing again each part whose code or content
 * is still on its way: what the reader is reading goes, until the part has come. Told as a transition, it waits for the part.
 *
 * Who the reader is does not wait: `useAuth` and `useUser` hear it at once, from the sign-in itself.
 *
 * Usage: `<SignInInTurn />`, the first child of `ClerkProvider`: a child's effect runs before its provider asks to be told.
 */
export default function SignInInTurn() {
  const clerk = useClerk()
  useLayoutEffect(() => takeTurns(clerk), [clerk])
  return null
}
