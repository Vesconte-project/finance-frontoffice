import { mkdir, rm, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { frameDocument } from './frame.mjs'

/* Writes the chat frame as Vercel publishes it (Build Output API, version 3): one file, with its headers at every
   address it can be opened by. */
const output = fileURLToPath(new URL('./.vercel/output/', import.meta.url))
const { html, headers } = await frameDocument()

await rm(output, { recursive: true, force: true })
await mkdir(`${output}static`, { recursive: true })
await writeFile(`${output}static/index.html`, html)
await writeFile(`${output}config.json`, `${JSON.stringify({ version: 3, routes: [{ src: '/(.*)', headers, continue: true }, { handle: 'filesystem' }] }, null, 2)}\n`)
