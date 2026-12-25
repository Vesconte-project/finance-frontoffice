import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import test from 'node:test'
import { TOOLS_FILE, backendList, toolsJson } from '../scripts/assistant-tools.mjs'

const { TOOL_NAMES, parseToolList } = createRequire(import.meta.url)('../.test-build/lib/assistant/tools-client.js')
const written = readFileSync(TOOLS_FILE, 'utf8')
const tools = JSON.parse(written)

test('the frame offers the tools this site can read, each in the shape the site takes from the backend', () => {
  assert.deepEqual(tools.map(({ name }) => name), [...TOOL_NAMES])
  assert.equal(parseToolList({ version: 'features.0123456789ab', tools: tools.map((tool) => ({ ...tool, title: tool.name })) }).tools.length, TOOL_NAMES.length)
  for (const tool of tools) assert.deepEqual(Object.keys(tool), ['name', 'description', 'inputSchema'])
})

const backend = backendList()
test('the frame offers the tools as finance-backend declares them', { skip: !backend && 'docs/ai-tools.json of finance-backend is not beside this repository' }, () => {
  assert.equal(written, toolsJson(backend), 'run node scripts/assistant-tools.mjs')
})

test('the frame is published with its headers at every address of its project', () => {
  const output = 'assistant-frame/.vercel/output/'
  try {
    execFileSync(process.execPath, ['assistant-frame/build.mjs'], { env: { ...process.env, NEXT_PUBLIC_APP_URL: 'https://site.example', VERCEL_ENV: '' } })
    const { routes } = JSON.parse(readFileSync(`${output}config.json`, 'utf8'))
    const files = routes.findIndex(({ handle }) => handle === 'filesystem')
    for (const address of ['/', '/index.html', '/index', '/other']) {
      const headers = Object.assign({}, ...routes.slice(0, files).filter(({ src }) => new RegExp(`^${src}$`).test(address)).map(({ headers }) => headers))
      assert.match(headers['content-security-policy'] ?? '', /connect-src https:\/\/openrouter\.ai; frame-ancestors https:\/\/site\.example; sandbox/, address)
    }
    assert.match(readFileSync(`${output}static/index.html`, 'utf8'), /^<!doctype html>/)
  } finally {
    rmSync('assistant-frame/.vercel', { recursive: true, force: true })
  }
})
