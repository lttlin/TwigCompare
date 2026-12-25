import assert from 'node:assert/strict'
import test from 'node:test'
import core from '../core.js'

const { analyze, compare, selectRows, makeReport } = core
const paths = (rows) => rows.map(({ beforePath, afterPath }) => [beforePath, afterPath])
const kinds = (rows) => rows.map((row) => row.change)

test('default keeps index order, the original API and all five sample changes', () => {
  const before = {
    ship: 'Plover', cargo: { weight: 720, fragile: true },
    stops: ['Kobe', 'Keelung'], berth: 4,
  }
  const after = {
    ship: 'Plover', cargo: { weight: '720', fragile: false },
    stops: ['Kobe', 'Shanghai'], pier: 6,
  }
  const rows = compare(before, after)
  assert.deepEqual(kinds(rows), ['type', 'value', 'value', 'removed', 'added'])
  assert.deepEqual(rows[0], {
    change: 'type', path: '/cargo/weight', before: 720, after: '720',
  })
  const result = analyze(before, after)
  assert.equal(result.matches.length, 0)
  assert.equal(selectRows(result, 'changes', '/STOPS')[0].path, '/stops/1')
  assert.equal(selectRows(result, 'changes', '', true).length, 1)
  assert.equal(makeReport(result).mode, 'index')
})

test('a permutation has matches and moves, with no false additions or edits', () => {
  const list = [{ id: 'A' }, { id: 'B' }, { id: 'C' }]
  const reordered = [list[2], list[1], list[0]]
  assert.equal(analyze(list, reordered).changes.length, 2)
  const result = analyze(list, reordered, 'id')
  assert.deepEqual(result.changes, [])
  assert.deepEqual(paths(result.matches), [['/0', '/2'], ['/1', '/1'], ['/2', '/0']])
  assert.deepEqual(paths(selectRows(result, 'moved', '')), [['/0', '/2'], ['/2', '/0']])
  assert.equal(selectRows(result, 'matches', 'b').length, 1)
  assert.equal(analyze(list, list, 'id').matches.length, 3)
})

test('preserves the two locations for real edits and absent sides for unmatched IDs', () => {
  const result = analyze(
    [{ id: 'AA', v: 1, gone: false }, { id: 'BB' }, { id: 'old' }],
    [{ id: 'new' }, { id: 'BB' }, { id: 'AA', v: '1', extra: null }],
    'id',
  )
  assert.deepEqual(kinds(result.changes), ['type', 'removed', 'added', 'removed', 'added'])
  assert.deepEqual(paths(result.changes), [
    ['/0/v', '/2/v'], ['/0/gone', null], [null, '/2/extra'], ['/2', null], [null, '/0'],
  ])
  for (const term of ['/0/v', '/2/V', 'aa']) {
    assert.equal(selectRows(result, 'changes', term, true)[0], result.changes[0])
  }
  assert.equal(selectRows(result, 'changes', 'NEW')[0].change, 'added')
  const report = makeReport(result)
  assert.deepEqual(report.changes.map((change) => change.matchIndex), [0, 0, 0, null, null])
  assert.equal(report.changes[2].beforeType, null)
  assert.equal(report.changes[2].afterType, 'null')
})

test('nested matching uses literal keys, escaped pointers and each local index', () => {
  const key = 'mesh.id/a~b'
  const left = { '': { 'a/b~': [
    { [key]: 'P', items: [{ [key]: 1, '~a/': 1 }, { [key]: 2 }] },
    { [key]: 'Q' },
  ] } }
  const right = { '': { 'a/b~': [
    { [key]: 'Q' },
    { [key]: 'P', items: [{ [key]: 2 }, { [key]: 1, '~a/': 2 }] },
  ] } }
  const result = analyze(left, right, key)
  assert.deepEqual(paths(result.changes), [
    ['//a~1b~0/0/items/0/~0a~1', '//a~1b~0/1/items/1/~0a~1'],
  ])
  assert.equal(result.matches.length, 4)
  assert.equal(result.changes[0].match.id, 1)
  assert.equal(makeReport(result).changes[0].matchIndex, 1)
})

test('only own properties qualify, including __proto__ and constructor', () => {
  for (const field of ['__proto__', 'constructor', 'toString', ' id ']) {
    const a = [{ [field]: '__proto__' }, { [field]: 'constructor' }]
    const result = analyze(a, a.toReversed(), field)
    assert.equal(result.matches.length, 2)
    assert.deepEqual(result.changes, [])
    assert.equal(analyze([{}], [], field).issues[0].reason, 'missing')
  }
  const parsed = JSON.parse('{"__proto__":{"x":7},"constructor":false}')
  assert.deepEqual(compare({}, parsed).map((d) => d.path), ['/__proto__', '/constructor'])
})

test('IDs are typed, never coerced, and false and zero match normally', () => {
  const values = [1, '1', 0, '0', false, 'false', true].map((id) => ({ id }))
  const result = analyze(values, values.toReversed(), 'id')
  assert.equal(result.issues[0].reason, 'mixedIds')
  assert.equal(result.fallbacks, 0)
  assert.equal(result.matches.length, 7)
  assert.equal(result.changes.length, 0)
  assert.equal(selectRows(result, 'matches', 'false').length, 2)
  const changed = analyze([{ id: 1 }], [{ id: '1' }], 'id')
  assert.deepEqual(kinds(changed.changes), ['removed', 'added'])
  assert.equal(changed.matches.length, 0)
  assert.equal(changed.issues[0].reason, 'mixedIds')
})

test('duplicates on either side report the first and repeated indices without dropping edits', () => {
  const repeated = [{ id: 1, n: 1 }, { id: 1, n: 2 }, { id: 1, n: 3 }]
  const unique = [{ id: 1, n: 4 }, { id: 2, n: 5 }]
  for (const side of ['before', 'after']) {
    const [a, b] = side === 'before' ? [repeated, unique] : [unique, repeated]
    const result = analyze(a, b, 'id')
    assert.equal(result.fallbacks, 1)
    assert.deepEqual(result.matches, [])
    assert.deepEqual(result.issues.map((issue) => [issue.reason, issue.side, issue.first, issue.index]), [
      ['duplicate', side, 0, 1], ['duplicate', side, 0, 2],
    ])
    assert.equal(selectRows(result, 'issues', '/2').length, 1)
    assert.deepEqual(result.changes, analyze(a, b).changes)
  }
})

test('missing, invalid and unsafe IDs or mixed arrays fall back visibly by array', () => {
  for (const [item, reason] of [
    [{}, 'missing'], [null, 'nonObject'], [1, 'nonObject'], [[], 'nonObject'],
    [{ id: null }, 'invalidId'], [{ id: {} }, 'invalidId'], [{ id: [] }, 'invalidId'],
    [{ id: '  ' }, 'invalidId'], [{ id: '' }, 'invalidId'],
    [{ id: 9007199254740992 }, 'unsafeId'],
  ]) {
    const a = [{ id: 1 }, item]
    const b = [{ id: 2 }, { id: 1 }]
    const result = analyze(a, b, 'id')
    assert.equal(result.issues[0].reason, reason)
    assert.equal(result.issues[0].index, 1)
    assert.equal(result.fallbacks, 1)
    assert.deepEqual(result.changes, analyze(a, b).changes)
  }
})

test('a fallback inside a moved parent preserves both prefixes and valid siblings', () => {
  const a = [{ id: 1, x: [1, 2], y: [{ id: 1 }, { id: 2 }] }, { id: 2 }]
  const b = [{ id: 2 }, { id: 1, x: [1, 3], y: [{ id: 2 }, { id: 1 }] }]
  const result = analyze(a, b, 'id')
  assert.deepEqual(paths(result.changes), [['/0/x/1', '/1/x/1']])
  assert.deepEqual(paths(result.issues)[0], ['/0/x', '/1/x'])
  assert.equal(result.matches.length, 4)
  assert.equal(makeReport(result).summary.fallbackArrays, 1)
})

test('empty arrays, empty key names, root and missing paths are distinct', () => {
  assert.deepEqual(analyze([], [], 'id').issues, [])
  assert.deepEqual(paths(analyze([], [{ id: 0 }], 'id').changes), [[null, '/0']])
  assert.deepEqual(paths(analyze(null, []).changes), [['', '']])
  assert.deepEqual(paths(analyze({ '': false }, {}).changes), [['/', null]])
  assert.deepEqual(paths(analyze({ x: [] }, { x: '[]' }, 'id').changes), [['/x', '/x']])
})

test('full reports are unfiltered, uncapped and exclude IDs and original values', () => {
  const a = Array.from({ length: 420 }, (_, i) => ({ id: 'ID_PRIVATE_' + i, x: 'OLD_VALUE' }))
  const b = a.map(({ id }) => ({ id, x: 'NEW_VALUE' })).reverse()
  a.push({ id: 'ID_REMOVED', text: 'OLD_VALUE' })
  b.push({ id: 'ID_ADDED', text: 'NEW_VALUE' })
  const result = analyze({ a, b: [{ id: 'ID_BAD' }, { id: 'ID_BAD' }] }, { a: b, b: [] }, 'id')
  assert.equal(selectRows(result, 'changes', 'does-not-exist').length, 0)
  const report = JSON.parse(JSON.stringify(makeReport(result)))
  assert.deepEqual(report.summary, {
    changes: 424, matched: 420, moved: 420, fallbackArrays: 1, issues: 1,
  })
  assert.equal(report.changes.length, 424)
  assert.equal(report.matches.length, 420)
  assert.equal(report.issues[0].reason, 'duplicate')
  assert.doesNotMatch(JSON.stringify(report), /ID_|OLD_VALUE|NEW_VALUE/)
})

test('rejects excessive depth even in an unmatched branch, and nonfinite numbers', () => {
  let deep = 0
  for (let i = 0; i < 120; i++) deep = [deep]
  assert.doesNotThrow(() => analyze(null, deep))
  assert.throws(() => analyze({}, { deep }), /depth/)
  assert.throws(() => analyze(0, JSON.parse('1e999')), /number/)
})
