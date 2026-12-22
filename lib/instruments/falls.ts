import { formatInstrumentValue } from './format'

/** How long a fall took, for the lists under the charts of falls: "12 months down, 9 back". One that goes on says where it stands. */
export function fallWords({ monthsDown, monthsBack, now }: { monthsDown: number; monthsBack: number | null; now: number | null }): string {
  const down = `${monthsDown} month${monthsDown === 1 ? '' : 's'} down`
  return monthsBack === null ? `${down}, not back yet${now === null ? '' : `, now ${formatInstrumentValue(now, { kind: 'percent' })}`}` : `${down}, ${monthsBack} back`
}
