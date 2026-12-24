'use client'

import { useCallback, useSyncExternalStore } from 'react'

/** What a change was about: `JustSaved` with the same topic draws its words. */
export type SavedTopic = 'name' | 'photo' | 'email' | 'password' | 'google' | 'key'
export type SavedAbout = Readonly<{ topic: SavedTopic; /** Which address or provider, where there are several. */ id?: string }>
type SavedChange = Readonly<{ words: string; id: string | undefined }>

/** As long as the announcement stays (`announce.ts`). */
export const SAVED_FOR = 6_000

/*
 * Kept outside React, because the row that shows it can be a new one: a password just set turns
 * `Not set` into `Set`. It is about this page only: nothing is stored.
 */
const changes = new Map<SavedTopic, SavedChange>()
const ends = new Map<SavedTopic, ReturnType<typeof setTimeout>>()
const listeners = new Set<() => void>()
const tell = () => listeners.forEach((listener) => listener())

/** Marks a change as just saved, for `SAVED_FOR`. A second one on the same topic starts the time again. */
export function markSaved({ topic, id }: SavedAbout, words: string): void {
  clearTimeout(ends.get(topic))
  changes.set(topic, { words, id })
  ends.set(topic, setTimeout(() => {
    changes.delete(topic)
    tell()
  }, SAVED_FOR))
  tell()
}

/** The words of a change just saved, or null. With `id`, only of a change to that one. */
export function savedWords({ topic, id }: SavedAbout): string | null {
  const change = changes.get(topic)
  return change && (id === undefined || id === change.id) ? change.words : null
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export function useSavedWords(topic: SavedTopic, id?: string): string | null {
  return useSyncExternalStore(subscribe, useCallback(() => savedWords({ topic, id }), [topic, id]), () => null)
}
