import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import test from 'node:test'

/** The test files that `npm test` runs: those it compiles, and those it gives to node, which runs one file unless told `--test`. */
function run(script: string): string[] {
  return script.split('&&').flatMap((command) => {
    const [name, ...rest] = command.trim().split(/\s+/)
    const files = rest.filter((word) => /^tests\/[\w-]+\.test\.(?:ts|mjs)$/.test(word))
    if (name === 'tsc' || (name === 'node' && rest[0] === '--test')) return files
    return name === 'node' ? files.filter((file) => file === rest[0]) : []
  })
}

test('npm test runs every test file', () => {
  const { scripts } = JSON.parse(readFileSync('package.json', 'utf8')) as { scripts: { test: string } }
  const files = readdirSync('tests').filter((file) => /\.test\.(?:ts|mjs)$/.test(file)).map((file) => `tests/${file}`)
  assert.deepEqual(files.filter((file) => !run(scripts.test).includes(file)), [])
  assert.deepEqual(run('node tests/one.test.mjs --test tests/two.test.mjs'), ['tests/one.test.mjs'])
})
