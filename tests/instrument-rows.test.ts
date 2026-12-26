import assert from 'node:assert/strict'
import test from 'node:test'
import { afterGap, EACH_END, LIST_FIRST, TABLE_FIRST, lateRows, sortRows } from '../lib/instruments/rows'

test('a phone opens a list on 5 rows and a table on 8; two more are not worth a button', () => {
  assert.equal(lateRows(20).filter((late) => late === undefined).length, LIST_FIRST)
  assert.equal(lateRows(20, { first: TABLE_FIRST }).filter((late) => late === undefined).length, TABLE_FIRST)
  assert.ok(lateRows(LIST_FIRST + 2).every((late) => late === undefined))
  assert.deepEqual(lateRows(0), [])
})

test('a wide screen shortens only where asked, and a chosen row is never late', () => {
  const late = lateRows(30, { first: 8, wide: 15, keep: (index) => index === 20 })
  assert.deepEqual([late[7], late[8], late[14], late[15], late[20]], [undefined, 'phone', 'phone', 'always', undefined])
  assert.ok(!lateRows(30).includes('always'))
})

test('a missing value goes last whichever way the table is ordered', () => {
  const rows = [{ v: 2 }, { v: null }, { v: 5 }, { v: 1 }]
  assert.deepEqual(sortRows(rows, (row) => row.v, true).map((row) => row.v), [5, 2, 1, null])
  assert.deepEqual(sortRows(rows, (row) => row.v, false).map((row) => row.v), [1, 2, 5, null])
  assert.deepEqual(rows.map((row) => row.v), [2, null, 5, 1], 'the rows given are left as they were')
})

test('a list with two sides opens on both of its ends', () => {
  // One whose room is kept before it comes opens on as many rows wherever the kept one is.
  const open = (...keep: number[]) => lateRows(18, { bothEnds: true, opens: 7, keep: (index) => keep.includes(index) }).flatMap((late, index) => (late ? [] : [index]))
  assert.deepEqual([open(), open(0), open(9), open(17), open(9, 17)], [[0, 1, 2, 3, 15, 16, 17], [0, 1, 2, 3, 15, 16, 17], [0, 1, 2, 9, 15, 16, 17], [0, 1, 2, 14, 15, 16, 17], [0, 1, 2, 9, 15, 16, 17]])
  assert.ok(lateRows(9, { bothEnds: true, opens: 7 }).every((item) => item === undefined))
  const late = lateRows(14, { bothEnds: true })
  assert.deepEqual(late.flatMap((item, index) => (item ? [] : [index])), [0, 1, 2, 11, 12, 13])
  assert.deepEqual(late.flatMap((_, index) => (afterGap(late, index) ? [index] : [])), [14 - EACH_END])
  assert.ok(lateRows(EACH_END * 2 + 2, { bothEnds: true }).every((item) => item === undefined))
})
