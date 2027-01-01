import { test, type TestInfo } from '@playwright/test'

const NAMES = new WeakMap<TestInfo, string>()

/**
 * A Model Lab state (`plan=pro;credits=low`) in a made-up world of the running test alone (`world=`, lib/model-lab/fixtures/source.ts).
 * What is run, kept, proposed or read there is not in the world that every other test reads, and a server that stays up gives the next
 * run of the test a new one. A state that names its world keeps it.
 *
 * Usage: `value: encodeURIComponent(inOwnWorld(state))` in the preview cookie of a spec that changes something; `inOwnWorld()` for a
 * test that asks for no state.
 */
export function inOwnWorld(state = ''): string {
  if (/(?:^|;)world=/.test(state)) return state
  const info = test.info()
  if (!NAMES.has(info)) NAMES.set(info, `t-${info.testId.replace(/[^a-z0-9]/g, '').slice(-16)}-${info.repeatEachIndex}-${Date.now().toString(36)}`)
  return `${state ? `${state};` : ''}world=${NAMES.get(info)}`
}
