import { execFileSync } from 'node:child_process'
import { appendFileSync, readFileSync } from 'node:fs'
import { posix } from 'node:path'
import { pathToFileURL } from 'node:url'

/** A change to one of these asks for the browser tests whatever it says. What they read, they bring with them. */
const ASKS = /^(app\/|assistant-frame\/|components\/|hooks\/|public\/|e2e\/|playwright\.|next\.config\.|postcss\.config\.|tsconfig\.json$|proxy\.ts$|instrumentation(-client)?\.ts$|vercel\.json$|package-lock\.json$|\.npmrc$|scripts\/(ci-scope|check-browser-qa|e2e-backend-stub)\.mjs$|\.github\/workflows\/(frontend-qa|ci)\.yml$)/
/** Pages for robots alone: what only they read needs a build and no browser. */
const FOR_ROBOTS = ['app/robots.ts', 'app/sitemap.ts']
const READS = /\.(?:[cm]?[jt]sx?|css)$/
const ENDINGS = ['', '.ts', '.tsx', '.mts', '.js', '.jsx', '.mjs', '.cjs', '.json', '.css', '/index.ts', '/index.tsx', '/index.js', '/index.mjs']

/** The files that a source names: each quoted text that is the path of one, so an import of any form and a file read by its path. */
function named(file, source, tree) {
  const found = []
  // The next quote may close one text and open another, so it is looked at and not taken.
  for (const [, quote, text] of source.matchAll(/(["'`])(?=([^"'`\s]+)["'`])/g)) {
    const here = /^\.{1,2}\//.test(text), alias = text.startsWith('@/')
    // A path from the root in backquotes is one that a comment speaks of.
    if (!here && !alias && (quote === '`' || !text.includes('/'))) continue
    const path = posix.normalize(here ? posix.join(posix.dirname(file), text) : alias ? text.slice(2) : text).replace(/\?.*$/, '')
    const match = ENDINGS.map((ending) => path + ending).find((one) => tree.has(one)) ?? [path.replace(/\.([cm]?)js(x?)$/, '.$1ts$2'), path.replace(/\.js$/, '.tsx')].find((one) => tree.has(one))
    if (match) found.push(match)
  }
  return found
}

/** Each of these files, and all that they read, straight or through others. Who names a page for robots does not read what it reads. */
function readBy(roots, files, read) {
  const reached = new Set(roots)
  // A set gives what is added to it during the loop too.
  for (const file of reached) if (READS.test(file)) for (const one of named(file, read(file), files)) if (!FOR_ROBOTS.includes(one)) reached.add(one)
  return reached
}

/**
 * What a file asks for by who reads it: 'browser' when a page, a route, the build's settings or a browser test does, 'build' when
 * only the pages for robots do. It runs before `npm ci`, so it has no compiler: it takes too many files rather than too few, and
 * tests/ci-scope.test.mjs holds it to what TypeScript resolves. `tree`: the files of the repository; `read`: the text of one.
 */
export function readers(tree, read) {
  const files = new Set(tree), pages = readBy(tree.filter((file) => ASKS.test(file) && !FOR_ROBOTS.includes(file)), files, read)
  const robots = readBy(FOR_ROBOTS.filter((file) => files.has(file)), files, read)
  return (file) => {
    if (FOR_ROBOTS.includes(file)) return 'build'
    // Nothing tells who read a file that is gone, so a page did, unless it was a unit test or a document.
    if (ASKS.test(file) || pages.has(file) || (!files.has(file) && !/^tests\/.*\.test\.|^docs\/|\.md$/.test(file))) return 'browser'
    return robots.has(file) ? 'build' : null
  }
}

/** `asks`: what `readers` says of a file. */
export function classifyChanges(files, beforePackage, afterPackage, asks) {
  let verify = false
  let build = false
  let browser = false
  for (const file of files) {
    const asked = asks(file)
    if (file === 'package.json') {
      verify = true
      // A unit-test-list edit does not change the app or the browser harness.
      // Every other manifest change conservatively requires full browser QA.
      const withoutTest = value => {
        const copy = structuredClone(value)
        if (copy?.scripts) delete copy.scripts.test
        return copy
      }
      if (!beforePackage || !afterPackage ||
          JSON.stringify(withoutTest(beforePackage)) !== JSON.stringify(withoutTest(afterPackage))) browser = true
    } else if (asked) {
      if (asked === 'browser') browser = true
      else build = true
    } else if (/\.(?:[cm]?[jt]sx?|json|toml|ya?ml)$/.test(file) || /^(lib|tests|scripts|supabase)\//.test(file)) {
      verify = true
    }
  }
  return { verify: verify || build || browser, build: build || browser, browser }
}

function git(...args) {
  return execFileSync('git', args, { encoding: 'utf8' }).trim()
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const head = process.env.HEAD_SHA || 'HEAD'
  const before = process.env.BEFORE
  const base = process.env.EVENT_NAME === 'pull_request'
    ? process.env.PR_BASE
    : before && !/^0+$/.test(before) ? before : git('rev-list', '--max-parents=0', head)
  if (!base) throw new Error('CI scope requires an explicit base revision')
  const files = git('diff', '--no-renames', '--name-only', '-z', base, head).split('\0').filter(Boolean)
  const manifest = ref => {
    // A missing/deleted/invalid manifest must select the full path, not skip QA.
    try { return JSON.parse(git('show', `${ref}:package.json`)) } catch { return undefined }
  }
  const tree = git('ls-tree', '-r', '-z', '--name-only', head).split('\0').filter(Boolean)
  const scope = classifyChanges(files, files.includes('package.json') ? manifest(base) : undefined,
    files.includes('package.json') ? manifest(head) : undefined, readers(tree, (file) => readFileSync(file, 'utf8')))
  const output = Object.entries(scope).map(([key, value]) => `${key}=${value}`).join('\n') + '\n'
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, output)
  process.stdout.write(output)
}
