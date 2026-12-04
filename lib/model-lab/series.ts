/**
 * Each value over its running high, minus 1: the engine's drawdown definition
 * (finance-backend `series.drawdown`), for a line the platform does not serve one for
 * (the benchmark). The first day is the first high, as in the engine. Shape only:
 * the run page draws it as an outline and prints no figure from it.
 */
export function fallFromHigh(series: readonly number[]): number[] {
  let high = -Infinity
  return series.map((v) => {
    high = Math.max(high, v)
    return high > 0 ? v / high - 1 : 0
  })
}
