import { formatFullDay } from '../format-date'

/** The reader's key at OpenRouter once this browser forgets it, as the panel and the account page say it. */
export const OPENROUTER_COPY = {
  worksUntil: 'At OpenRouter the key works until {date}.',
  works: 'At OpenRouter the key goes on working.',
  keys: 'Keys at OpenRouter',
} as const

/** What becomes of the key there. The date stays on one line. */
export const keyGoesOn = (worksUntil: number | null) =>
  worksUntil === null ? OPENROUTER_COPY.works : OPENROUTER_COPY.worksUntil.replace('{date}', (formatFullDay(worksUntil) ?? '').replaceAll(' ', '\u00a0'))
