import { test } from '@playwright/test'

/**
 * A Model Lab state (`plan=pro;credits=low`) in a made-up world of the running test alone (`world=`, lib/model-lab/fixtures/source.ts).
 * What is run, kept, proposed or read there is not in the world that every other test reads. One that names its world keeps it.
 *
 * Usage: `value: encodeURIComponent(inOwnWorld(state))` in the preview cookie of a spec that changes something; `inOwnWorld()` for a
 * test that asks for no state.
 */
export function inOwnWorld(state = ''): string {
  if (/(?:^|;)world=/.test(state)) return state
  const { testId, repeatEachIndex, retry } = test.info()
  return `${state ? `${state};` : ''}world=t-${testId.replace(/[^a-z0-9]/g, '').slice(-24)}-${repeatEachIndex}-${retry}`
}
