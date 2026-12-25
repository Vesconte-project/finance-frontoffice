import type { BrowserContext } from '@playwright/test'

/**
 * What the backend's feature catalogue says of the assistant, its chat, the AI connections and
 * prepared tests, on the synthetic data of `lib/model-lab/fixtures/access.ts`: `open` to this
 * account, or `released` to everyone. Without this call they are closed, as for any reader.
 */
export const openFeatures = (context: BrowserContext, baseURL: string | undefined, qa: 'open' | 'released' | 'closed' = 'open') =>
  context.addCookies([{ name: 'model_lab_preview', value: `qa=${qa}`, url: baseURL! }])
