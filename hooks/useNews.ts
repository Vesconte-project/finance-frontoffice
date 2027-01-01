import { useContext, useLayoutEffect, useState, useSyncExternalStore, type Context } from 'react'

/** A value that can change after the page is drawn, with those who listen to it. The object itself stays. */
export type News<T> = { now: () => T; first: () => T; tell: (value: T) => void; listen: (heard: () => void) => () => void }

function newsOf<T>(first: T): News<T> {
  const listeners = new Set<() => void>()
  let now = first
  return {
    now: () => now,
    first: () => first,
    tell: (value) => { if (!Object.is(now, value)) { now = value; listeners.forEach((heard) => heard()) } },
    listen: (heard) => { listeners.add(heard); return () => { listeners.delete(heard) } },
  }
}

/**
 * For a context above blocks that the server is still sending. A context whose value changes makes React draw each of them anew, so that
 * one that has just come is put on the page, thrown away and put on it again. Given as news, the context stays and only its readers hear.
 *
 * Usage: `<Choices.Provider value={useNews(choices)}>`, read with `useHeard(Choices)`.
 */
export function useNews<T>(value: T): News<T> {
  const [news] = useState(() => newsOf(value))
  // Before the browser paints: nobody sees the value from before.
  useLayoutEffect(() => news.tell(value), [news, value])
  return news
}

const nobody = () => () => undefined
/** The value now, and null outside its provider. What the server sent is taken over with the value that it had. */
export function useHeard<T>(context: Context<News<T> | null>): T | null {
  const news = useContext(context)
  return useSyncExternalStore<T | null>(news?.listen ?? nobody, news?.now ?? none, news?.first ?? none)
}
const none = () => null
