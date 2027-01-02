import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { build } from 'esbuild'

/*
 * Builds the two standalone pages of the chat: one HTML file each, with everything inside. The site
 * serves the one that ends the login; the frame is a small site of its own (`assistant-frame/`).
 */

const FRAME_DIRECTORY = 'components/assistant/frame'
const read = (file: string) => readFile(path.join(/* turbopackIgnore: true */ process.cwd(), file))
const hash = (text: string) => `'sha256-${createHash('sha256').update(text).digest('base64')}'`

async function script(entry: string, define: Record<string, string>): Promise<string> {
  const result = await build({
    entryPoints: [path.join(/* turbopackIgnore: true */ process.cwd(), FRAME_DIRECTORY, entry)],
    bundle: true,
    write: false,
    format: 'iife',
    target: 'es2022',
    minify: true,
    legalComments: 'none',
    define,
  })
  // The bundle is written inside a script element.
  return result.outputFiles[0].text.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--')
}

const SANS = { file: 'IBMPlexSans-Regular', family: 'IBM Plex Sans', weight: 400 }
const FRAME_FONTS = [SANS, { ...SANS, file: 'IBMPlexSans-Medium', weight: 500 }, { file: 'IBMPlexMono-Medium', family: 'IBM Plex Mono', weight: 500 }]

async function styles(wanted: typeof FRAME_FONTS): Promise<string> {
  const fonts = await Promise.all(wanted.map(async ({ file, family, weight }) =>
    `@font-face{font-family:"${family}";font-weight:${weight};src:url(data:font/woff2;base64,${(await read(`app/fonts/${file}.woff2`)).toString('base64')}) format("woff2")}`))
  return `${fonts.join('')}\n${(await read(`${FRAME_DIRECTORY}/frame.css`)).toString('utf8')}`
}

async function page({ entry, fonts, title, fallback, policy, define = {} }: { entry: string; fonts: typeof FRAME_FONTS; title: string; fallback: string; policy: string; define?: Record<string, string> }): Promise<Response> {
  const [code, css] = await Promise.all([script(entry, define), styles(fonts)])
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title}</title><style>${css}</style></head><body>${fallback}<script>${code}</script></body></html>`
  return new Response(html, {
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'content-security-policy': `default-src 'none'; script-src ${hash(code)}; style-src ${hash(css)}; font-src data:; base-uri 'none'; form-action 'none'; require-trusted-types-for 'script'; trusted-types 'none'; ${policy}`,
      'referrer-policy': 'no-referrer',
      'x-content-type-options': 'nosniff',
    },
  })
}

/** The frame, for the one site that may show it (`chatSiteOrigin` in `lib/assistant/addresses.ts`). */
export const framePage = (site: string) => page({
  entry: 'main.ts',
  fonts: FRAME_FONTS,
  title: 'Vesconte',
  fallback: '<p class="note">This page only works inside Vesconte.</p>',
  policy: `connect-src https://openrouter.ai; frame-ancestors ${site}; sandbox allow-scripts allow-same-origin`,
  define: { SITE_ORIGIN: JSON.stringify(site) },
})

export const connectPage = () => page({
  entry: 'connect-main.ts',
  fonts: [SANS],
  title: 'Vesconte',
  fallback: '',
  policy: "frame-ancestors 'none'",
})
