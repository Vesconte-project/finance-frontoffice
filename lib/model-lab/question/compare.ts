import { isUuid } from '../validate'

export type Side = Readonly<{ testId: string; version: number | null }>

/** `?answers=<test>[:<version>],<test>[:<version>]`: one side or two. Null when it names no test. */
export function readAnswersParam(raw: string | string[]): readonly [Side, Side?] | null {
  const parts = (Array.isArray(raw) ? raw[0] : raw).split(',')
  const sides = parts.map((part): Side | null => {
    const [testId, version] = part.split(':')
    if (!isUuid(testId) || (version !== undefined && !/^[1-9]\d{0,6}$/.test(version))) return null
    return { testId, version: version ? Number(version) : null }
  })
  const [a, b] = sides
  return a && sides.length <= 2 && b !== null ? (b ? [a, b] : [a]) : null
}
