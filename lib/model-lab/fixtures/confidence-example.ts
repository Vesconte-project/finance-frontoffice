import type { ConfidenceExample } from '@/components/model-lab/composer/BoardParts'

/*
 * Made-up daily confidence for one example stock (Composer6 "Rules on confidence"). Fixtures
 * only (FV-37): the platform serves no such series, so production draws Being built instead.
 * Deterministic: a slow wave plus a fixed jitter, between about 40% and 75%.
 */
export const FIXTURE_CONFIDENCE: ConfidenceExample = {
  daily: Array.from({ length: 160 }, (_, i) => {
    const wave = 56 + 12 * Math.sin(i / 14) + 5 * Math.sin(i / 5.3)
    const jitter = ((i * 37) % 11) - 5
    return Math.round((wave + jitter) * 10) / 10
  }),
}
