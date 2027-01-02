import type { Send } from '../question/api'
import { reading, type Read } from '../question/shape'
import { readCheck, readForecasts, readHandedIn, readModel, readModels, readNight, readNights } from './read'

export type Line = Readonly<{ for: string; value: string }>
export type Target = Readonly<{ concept: string; thing: string; detail: Readonly<Record<string, string>>; every: string | null }>
export type ForecastQuery = Readonly<{ cursor?: string | null; limit?: number; model?: string | null; test_id?: string | null; statement?: string | null; state?: string | null; origin?: string | null }>

/** Every call about what models said, with its strict reader. The pages and the browser use the same list, and so can a program: nothing is worked out after it. */
export function lifeApi(send: Send) {
  const at = <T>(name: string, read: Read<T>) => (value: unknown): T => reading(() => read(value, name)).value
  return {
    forecasts: (query: ForecastQuery = {}, signal?: AbortSignal) => send('GET', '/forecasts', { query, signal }).then(at('forecasts', readForecasts)),
    nights: (query: Readonly<{ cursor?: string | null; limit?: number }> = {}) => send('GET', '/seals', { query }).then(at('seals', readNights)),
    night: (night: number, cursor: string | null = null) => send('GET', `/seals/${night}`, { query: { cursor, limit: 10_000 } }).then(at('seals', readNight)),
    models: (query: Readonly<{ cursor?: string | null; limit?: number }> = {}) => send('GET', '/kept-models', { query }).then(at('models', readModels)),
    model: (id: string) => send('GET', `/kept-models/${id}`, {}).then(at('model', readModel)),
    stop: (id: string) => send('POST', `/kept-models/${id}/stop`, { body: {} }).then(at('model', readModel)),
    check: (body: Readonly<{ target: Target; lines: readonly Line[] }>, signal?: AbortSignal) => send('POST', '/kept-models/outside/check', { body, signal }).then(at('check', readCheck)),
    bringIn: (body: Readonly<{ name: string; made_by: string; target: Target; speaks_every: string | null }>, key: string) => send('POST', '/kept-models/outside', { body, key }).then(at('model', readModel)),
    handIn: (id: string, body: Readonly<{ lines: readonly Line[]; cost: number | null }>, key: string) => send('POST', `/kept-models/${id}/statements`, { body, key }).then(at('handed', readHandedIn)),
  }
}
export type LifeApi = ReturnType<typeof lifeApi>

/** Where a program reads the same as the page. The browser's session opens it. */
export const jsonHref = (path: string): string => `/api/model-lab/question${path}`
