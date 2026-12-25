import assert from 'node:assert/strict'
import test from 'node:test'
import core from '../core.js'
const { compare } = core
test('TwigCompare · compare', () => {
  const diff = compare({ 'a/b': 1, arr: [null] }, { 'a/b': '1', arr: [] })
  assert.deepEqual(
    diff.map((d) => d.change),
    ['type', 'removed'],
  )
  assert.equal(diff[0].path, '/a~1b')
  assert.equal(compare({ x: 2, a: 1 }, { a: 1, x: 2 }).length, 0)
})
