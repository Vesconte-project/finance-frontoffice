import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import test from 'node:test'
import { PUBLISHED, brokenEntries, parseEntries } from '../scripts/check-legal-published.mjs'

const SCRIPT = resolve('scripts/check-legal-published.mjs')

test('a new entry is fine; a changed or missing one is named', () => {
  assert.deepEqual(brokenEntries({}, { 'terms 1.0': 'a' }), [])
  assert.deepEqual(brokenEntries({ 'terms 1.0': 'a' }, { 'terms 1.0': 'a', 'terms 1.1': 'b' }), [])
  assert.deepEqual(brokenEntries({ 'terms 1.0': 'a', 'privacy 1.0': 'b', 'notice 1.0': 'c' }, { 'terms 1.0': 'x', 'notice 1.0': 'c' }), [
    'terms 1.0: the fingerprint is another one',
    'privacy 1.0: the entry is gone',
  ])
  // A name every object has is not an entry.
  assert.deepEqual(brokenEntries({ toString: 'a' }, {}), ['toString: the entry is gone'])
})

test('a list that cannot be read is refused', () => {
  assert.deepEqual(parseEntries('{"terms 1.0":"a"}', 'here'), { 'terms 1.0': 'a' })
  for (const text of ['', '{', '[]', 'null', '"a"', '{"terms 1.0":1}']) assert.throws(() => parseEntries(text, 'here'), /legal-published\.json here is not/, text)
})

/** A repository of its own, so that the script reads real commits. */
function repository(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'legal-published-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  const env = { PATH: process.env.PATH, HOME: cwd, GIT_CONFIG_NOSYSTEM: '1' }
  const git = (...args) => execFileSync('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.com', ...args], { cwd, env, encoding: 'utf8', stdio: 'pipe' }).trim()
  const write = (content) => {
    mkdirSync(dirname(join(cwd, PUBLISHED)), { recursive: true })
    writeFileSync(join(cwd, PUBLISHED), typeof content === 'string' ? content : JSON.stringify(content))
  }
  const commit = (content) => {
    if (content !== undefined) write(content)
    git('add', '-A')
    git('commit', '--allow-empty', '-q', '-m', 'x')
    return git('rev-parse', 'HEAD')
  }
  const check = (variables) => {
    const { status, stdout, stderr } = spawnSync(process.execPath, [SCRIPT], { cwd, env: { ...env, ...variables }, encoding: 'utf8' })
    return { status, said: stdout + stderr }
  }
  git('init', '-q', '-b', 'main')
  return { git, write, commit, check }
}

test('the script compares this change with the base commit', (t) => {
  const { write, commit, check } = repository(t)
  const without = commit()
  const base = commit({ 'terms 1.0': 'a' })
  const pull = { EVENT_NAME: 'pull_request', PR_BASE: base }
  commit({ 'terms 1.0': 'a', 'terms 1.1': 'b' })
  assert.deepEqual(check(pull).status, 0)
  assert.deepEqual(check({ EVENT_NAME: 'push', BEFORE: base }).status, 0)
  write({ 'terms 1.0': 'x' })
  for (const variables of [pull, { EVENT_NAME: 'push', BEFORE: base }]) {
    const { status, said } = check(variables)
    assert.equal(status, 1)
    assert.match(said, /terms 1\.0: the fingerprint is another one/)
    assert.match(said, /add a new version/)
  }
  // The base had no such file yet: there is nothing to keep.
  assert.equal(check({ ...pull, PR_BASE: without }).status, 0)
})

test('the script fails when it cannot read the base', (t) => {
  const { git, commit, check } = repository(t)
  const damaged = commit('{ not a list')
  commit({ 'terms 1.0': 'a' })
  const refused = (variables, reason) => {
    const { status, said } = check(variables)
    assert.equal(status, 1, said)
    assert.match(said, /cannot compare with the base branch/)
    assert.match(said, reason)
  }
  refused({}, /the base commit is not given/)
  refused({ EVENT_NAME: 'pull_request', BEFORE: git('rev-parse', 'HEAD') }, /the base commit is not given/)
  refused({ EVENT_NAME: 'push', BEFORE: '0'.repeat(40) }, /the base commit is not given/)
  refused({ EVENT_NAME: 'pull_request', PR_BASE: '1'.repeat(40) }, /is not in this checkout/)
  refused({ EVENT_NAME: 'pull_request', PR_BASE: damaged }, /is not JSON/)
  git('rm', '-q', PUBLISHED)
  refused({ EVENT_NAME: 'pull_request', PR_BASE: git('rev-parse', 'HEAD') }, /no such file/)
})

test('a text published on the base after the pull request began is kept too', (t) => {
  const { git, commit, check } = repository(t)
  const began = commit({})
  git('checkout', '-q', '-b', 'change')
  git('checkout', '-q', 'main')
  commit({ 'terms 1.0': 'a' })
  git('checkout', '-q', 'change')
  git('merge', '-q', 'main')
  commit({ 'terms 1.0': 'x' })
  git('checkout', '-q', 'main')
  git('merge', '-q', '--no-ff', 'change')
  const { status, said } = check({ EVENT_NAME: 'pull_request', PR_BASE: began, HEAD_SHA: git('rev-parse', 'HEAD') })
  assert.equal(status, 1)
  assert.match(said, /terms 1\.0: the fingerprint is another one/)
})

test('CI runs the check on every change, with the base commit', () => {
  const step = readFileSync('.github/workflows/ci.yml', 'utf8').split(/\n {6}- /).find((part) => part.includes('run: node scripts/check-legal-published.mjs'))
  assert.ok(step, 'ci.yml does not run scripts/check-legal-published.mjs')
  assert.doesNotMatch(step, /^ *(if|continue-on-error):/m)
  assert.match(step, /PR_BASE: \$\{\{ github\.event\.pull_request\.base\.sha \}\}/)
  assert.match(step, /BEFORE: \$\{\{ github\.event\.before \}\}/)
})
