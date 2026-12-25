// A legal text that was published never changes: a change is a new version. The unit tests hold each
// text to its fingerprint in tests/fixtures/legal-published.json. This holds the fingerprints to the
// base branch, the copy that a change cannot edit. Pure Node and Git, no dependencies.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

export const PUBLISHED = 'tests/fixtures/legal-published.json'

/** What happened to the entries of the base. New entries are fine; the ones there must stay as they are. */
export function brokenEntries(base, now) {
  return Object.entries(base).flatMap(([name, fingerprint]) => {
    if (!Object.hasOwn(now, name)) return [`${name}: the entry is gone`]
    return now[name] === fingerprint ? [] : [`${name}: the fingerprint is another one`]
  })
}

/** The file as names and fingerprints. Anything else throws: an unreadable list proves nothing. */
export function parseEntries(text, where) {
  let entries
  try { entries = JSON.parse(text) } catch { throw new Error(`${PUBLISHED} ${where} is not JSON`) }
  if (entries === null || typeof entries !== 'object' || Array.isArray(entries) || Object.values(entries).some(value => typeof value !== 'string')) {
    throw new Error(`${PUBLISHED} ${where} is not a list of names and fingerprints`)
  }
  return entries
}

function git(...args) {
  return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
}

/**
 * The commits to compare with. A pull request runs on its merge into the base branch, whose first parent
 * is the base branch as it is now: the base commit of the event can be older.
 */
function baseCommits({ EVENT_NAME, PR_BASE, BEFORE, HEAD_SHA }) {
  const base = EVENT_NAME === 'pull_request' ? PR_BASE : BEFORE
  if (!base || /^0+$/.test(base)) throw new Error('the base commit is not given (PR_BASE for a pull request, BEFORE for a push)')
  if (EVENT_NAME !== 'pull_request') return [base]
  const [, first, second] = git('rev-list', '--parents', '-n', '1', HEAD_SHA || 'HEAD').split(' ')
  return second && first !== base ? [base, first] : [base]
}

/** The entries on a commit, or null when it has no such file yet. */
function entriesAt(commit) {
  try { git('cat-file', '-e', `${commit}^{tree}`) } catch { throw new Error(`commit ${commit} is not in this checkout`) }
  if (git('ls-tree', '--full-tree', '--name-only', commit, '--', PUBLISHED) === '') return null
  return parseEntries(git('show', `${commit}:${PUBLISHED}`), `on ${commit}`)
}

function main() {
  let checks
  try {
    const bases = baseCommits(process.env).map(commit => ({ commit, entries: entriesAt(commit) }))
    // Without the file on the base there is nothing to keep.
    const now = bases.some(({ entries }) => entries) ? parseEntries(readFileSync(PUBLISHED, 'utf8'), 'in this change') : {}
    checks = bases.map(({ commit, entries }) => ({ commit, kept: Object.keys(entries ?? {}).length, broken: brokenEntries(entries ?? {}, now) }))
  } catch (error) {
    process.stderr.write(`Published legal texts: cannot compare with the base branch, so the check fails.\n  ${error.message}\n`)
    return 1
  }
  const broken = [...new Set(checks.flatMap(check => check.broken))]
  if (broken.length) {
    process.stderr.write(`Published legal texts: ${broken.length} of the texts already published changed in ${PUBLISHED}:\n`)
    for (const problem of broken) process.stderr.write(`  ${problem}\n`)
    process.stderr.write('A published text never changes. Put the old text and its entry back, and add a new version in lib/legal/documents/.\n')
    return 1
  }
  process.stdout.write(`Published legal texts: ok (${checks.map(({ commit, kept }) => `${kept} on ${commit.slice(0, 8)}`).join(', ')})\n`)
  return 0
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = main()
