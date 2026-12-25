/** What the Model Lab's limits count, and so what the reader's AI may write a number of. */
export const COUNTED = ['days', 'months', 'years', 'stocks', 'tests'] as const
export type Counted = (typeof COUNTED)[number]
