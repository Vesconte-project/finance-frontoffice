import type { MetadataRoute } from 'next'
import { fetchBackendJson } from '@/lib/backend'
import { siteBaseUrl } from '@/lib/site-url'
import { publicSitemap, type Listed } from '@/lib/crawl-policy'

export const revalidate = 3600

async function readListings(): Promise<Listed[]> {
  try {
    const payload = await fetchBackendJson<{ items?: { id?: unknown; kind?: unknown }[] }>('/v1/instruments/index', {
      context: 'backend.sitemap.instrument_index', timeoutMs: 4000,
    })
    // Only a listing's id has no colon; the pages of the other kinds are not announced here.
    return (payload.items ?? []).flatMap(({ id, kind }) => typeof id === 'string' && !id.includes(':') ? [{ ticker: id, fund: kind === 'fund' }] : [])
  } catch { return [] }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  return publicSitemap(siteBaseUrl(), await readListings())
}
