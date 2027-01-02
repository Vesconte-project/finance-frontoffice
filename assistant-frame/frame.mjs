import { framePage } from '../components/assistant/frame/document.ts'
import { chatSiteOrigin } from '../lib/assistant/addresses.ts'

/** The frame's one page and its headers, for the site that `NEXT_PUBLIC_APP_URL` names. */
export async function frameDocument() {
  const site = chatSiteOrigin()
  if (!site) throw new Error('NEXT_PUBLIC_APP_URL has to be the address of the site that shows this frame, such as https://www.vesconte.com')
  const page = await framePage(site)
  return { html: await page.text(), headers: { ...Object.fromEntries(page.headers), 'cache-control': 'public, max-age=0, must-revalidate' } }
}
