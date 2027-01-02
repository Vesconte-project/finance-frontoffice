/** Where a value stands on a strip that runs from minus `end` to `end`, in percent of its width. Never past it. */
export const placeOnStrip = (value: number, end: number): number => Math.round(Math.max(0, Math.min(100, ((value + end) / (2 * end)) * 100)) * 100) / 100
