import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

/*
 * Writes the tools the chat frame offers to the reader's AI, as finance-backend commits them
 * (`docs/ai-tools.json`): name, description and arguments. What a tool answers is not the frame's.
 *
 *   node scripts/assistant-tools.mjs           writes components/assistant/frame/tools.json
 *   node scripts/assistant-tools.mjs --check   fails when the file is not what the backend declares
 *
 * finance-backend is read from FINANCE_BACKEND_DIR, or beside this repository.
 */
export const TOOLS_FILE = fileURLToPath(new URL('../components/assistant/frame/tools.json', import.meta.url))

/** The backend's list, or null where it is not at hand. */
export function backendList() {
  const root = fileURLToPath(new URL('..', import.meta.url))
  const folder = process.env.FINANCE_BACKEND_DIR || path.join(process.env.FINANCE_REPOS_DIR || path.join(root, '..'), 'finance-backend')
  const file = path.join(folder, 'docs/ai-tools.json')
  return existsSync(file) ? file : null
}

/** What the frame's file has to say, from the backend's list. */
export function toolsJson(file) {
  const tools = JSON.parse(readFileSync(file, 'utf8')).tools.map(({ name, description, inputSchema }) => ({ name, description, inputSchema }))
  return `${JSON.stringify(tools, null, 2)}\n`
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const file = backendList()
  if (!file) throw new Error('docs/ai-tools.json of finance-backend was not found: set FINANCE_BACKEND_DIR')
  const written = toolsJson(file)
  if (!process.argv.includes('--check')) writeFileSync(TOOLS_FILE, written)
  else if (readFileSync(TOOLS_FILE, 'utf8') !== written) throw new Error('components/assistant/frame/tools.json is not what finance-backend declares: run node scripts/assistant-tools.mjs')
}
